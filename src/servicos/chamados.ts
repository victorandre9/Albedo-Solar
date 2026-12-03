import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirAptoParaCampo, faltandoParaCampo } from "./pessoas";
import { classificarTriagem, distanciaKm, minutosChegada } from "@/lib/plantao";
import { digitosTelefone } from "@/lib/telefone";
import { enderecoTexto } from "@/lib/rota";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { concluirInterno, criarOSInterna } from "./ordens";

const ABREM = ["ATENDENTE", "GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "ENGENHEIRO"] as const;
const DESPACHAM = ["ATENDENTE", "ENGENHEIRO", "GESTOR_COMERCIAL"] as const;
const ATIVOS = ["DESPACHADO", "A_CAMINHO", "NO_LOCAL"] as const;

/** Clientes cujo telefone ou WhatsApp bate com o número que está ligando. */
export async function reconhecerTelefone(ctx: Contexto, telefone: string) {
  exigirPerfil(ctx, ...ABREM);
  const d = digitosTelefone(telefone);
  if (d.length < 8) return [];
  const fim = d.slice(-8);
  return dbDaEmpresa(ctx.empresaId).cliente.findMany({
    where: { OR: [{ telefone: { endsWith: fim } }, { whatsapp: { endsWith: fim } }] },
    include: { imoveis: true },
    take: 5,
  });
}

const triagem = z.object({
  faisca: z.boolean().optional(), cheiroQueimado: z.boolean().optional(), choque: z.boolean().optional(), fioExposto: z.boolean().optional(),
  semLuzRua: z.boolean().optional(), semLuzImovel: z.boolean().optional(), disjuntorDesarmando: z.boolean().optional(),
});

const novo = z.object({
  clienteId: z.string().min(1).optional(),
  imovelId: z.string().min(1).optional(),
  nomeContato: z.string().trim().min(1, "Informe quem está ligando.").max(120),
  telefone: z.string().transform(digitosTelefone).refine((v) => v.length >= 10 && v.length <= 11, "Telefone com DDD."),
  endereco: z.string().trim().max(200).optional(),
  bairro: z.string().trim().max(60).optional(),
  sintoma: z.string().trim().min(1, "Descreva o problema.").max(1000),
  triagem,
  urgencia: z.enum(["EMERGENCIA", "URGENTE", "AGENDAR", "CEMIG"]).optional(),
});

export async function abrirChamado(ctx: Contexto, entrada: z.input<typeof novo>, agora = new Date()) {
  exigirPerfil(ctx, ...ABREM);
  const d = validar(novo, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  let endereco = d.endereco;
  let bairro = d.bairro;
  let latitude: number | null = null;
  let longitude: number | null = null;
  if (d.clienteId && !(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  const imovel = d.imovelId
    ? await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId } })
    : d.clienteId
      ? await db.imovel.findFirst({ where: { clienteId: d.clienteId }, orderBy: { criadoEm: "asc" } })
      : null;
  if (d.imovelId && !imovel) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  if (imovel && !endereco) {
    endereco = enderecoTexto(imovel);
    bairro = imovel.bairro;
    latitude = imovel.latitude;
    longitude = imovel.longitude;
  }
  if (!endereco) throw new ErroDominio("INVALIDO", "Informe o endereço do atendimento.", { endereco: "Informe o endereço." });
  const { minutosPromessaPlantao } = await prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId }, select: { minutosPromessaPlantao: true } });
  return prisma.$transaction(async (tx) => {
    const { proximoNumeroChamado } = await tx.empresa.update({ where: { id: ctx.empresaId }, data: { proximoNumeroChamado: { increment: 1 } }, select: { proximoNumeroChamado: true } });
    return tx.chamado.create({
      data: {
        empresaId: ctx.empresaId,
        numero: proximoNumeroChamado - 1,
        clienteId: d.clienteId,
        imovelId: imovel?.id,
        nomeContato: d.nomeContato,
        telefone: d.telefone,
        endereco,
        bairro,
        latitude,
        longitude,
        sintoma: d.sintoma,
        triagem: d.triagem,
        urgencia: d.urgencia ?? classificarTriagem(d.triagem),
        atendenteId: ctx.usuarioId,
        abertoEm: agora,
        prazoChegada: new Date(agora.getTime() + minutosPromessaPlantao * 60_000),
      },
    });
  });
}

/** Chamados em aberto, do prazo mais apertado ao mais folgado. */
export async function filaChamados(ctx: Contexto, agora = new Date()) {
  const lista = await dbDaEmpresa(ctx.empresaId).chamado.findMany({
    where: { status: { in: ["ABERTO", ...ATIVOS] } },
    orderBy: { prazoChegada: "asc" },
  });
  const tecnicos = await nomes(ctx, lista.map((c) => c.tecnicoId).filter((x): x is string => Boolean(x)));
  return lista.map((c) => ({ ...c, tecnico: c.tecnicoId ? tecnicos[c.tecnicoId] : null, segundosRestantes: Math.round((c.prazoChegada.getTime() - agora.getTime()) / 1000) }));
}

async function nomes(ctx: Contexto, ids: string[]) {
  if (ids.length === 0) return {} as Record<string, string>;
  const us = await dbDaEmpresa(ctx.empresaId).usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } });
  return Object.fromEntries(us.map((u) => [u.id, u.nome]));
}

export async function obterChamado(ctx: Contexto, id: string) {
  const c = await dbDaEmpresa(ctx.empresaId).chamado.findFirst({ where: { id, ...(temPerfil(ctx.perfis, "DONO", ...DESPACHAM, "VENDEDOR_INTERNO") ? {} : { tecnicoId: ctx.usuarioId }) } });
  if (!c) throw naoEncontrado("Chamado");
  const n = await nomes(ctx, [c.atendenteId, c.tecnicoId].filter((x): x is string => Boolean(x)));
  return { ...c, atendente: n[c.atendenteId], tecnico: c.tecnicoId ? n[c.tecnicoId] : null };
}

/** Técnicos para despacho: de plantão agora primeiro, depois livres e mais perto. */
/** Posição mais antiga que isto não é usada (e é apagada). */
const VALIDADE_POSICAO_MS = 12 * 3_600_000;

export async function plantonistas(ctx: Contexto, chamadoId: string | null, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  // Localização do técnico só para quem despacha.
  const vePosicao = temPerfil(ctx.perfis, "DONO", ...DESPACHAM);
  await prisma.posicaoTecnico.deleteMany({ where: { empresaId: ctx.empresaId, em: { lt: new Date(agora.getTime() - VALIDADE_POSICAO_MS) } } });
  const [tecnicos, escala, ocupados, posicoes, chamado] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "TECNICO" } }, select: { id: true, nome: true, regiao: true, telefone: true } }),
    db.escalaPlantao.findMany({ where: { inicio: { lte: agora }, fim: { gt: agora } } }),
    db.chamado.findMany({ where: { status: { in: [...ATIVOS] } }, select: { tecnicoId: true, numero: true } }),
    vePosicao ? db.posicaoTecnico.findMany() : Promise.resolve([]),
    chamadoId ? db.chamado.findFirst({ where: { id: chamadoId } }) : null,
  ]);
  const ponto = chamado?.latitude != null && chamado.longitude != null ? { lat: chamado.latitude, lng: chamado.longitude } : null;
  const aptos = await faltandoParaCampo(ctx.empresaId, tecnicos.map((t) => t.id), agora);
  return tecnicos
    .map((t) => {
      const pos = posicoes.find((p) => p.tecnicoId === t.id);
      const emChamado = ocupados.find((o) => o.tecnicoId === t.id);
      return {
        ...t,
        deEscala: escala.some((e) => e.tecnicoId === t.id),
        ocupado: Boolean(emChamado),
        semTreinamento: aptos[t.id],
        chamadoAtual: emChamado?.numero ?? null,
        posicaoEm: pos?.em ?? null,
        distanciaKm: pos && ponto ? Math.round(distanciaKm(ponto, pos) * 10) / 10 : null,
      };
    })
    .sort((a, b) => Number(b.deEscala) - Number(a.deEscala) || Number(a.ocupado) - Number(b.ocupado) || (a.distanciaKm ?? 999) - (b.distanciaKm ?? 999));
}

export async function despachar(ctx: Contexto, id: string, tecnicoId: string, agora = new Date()) {
  exigirPerfil(ctx, ...DESPACHAM);
  const db = dbDaEmpresa(ctx.empresaId);
  const c = await db.chamado.findFirst({ where: { id } });
  if (!c) throw naoEncontrado("Chamado");
  if (c.status !== "ABERTO" && c.status !== "DESPACHADO") throw new ErroDominio("INVALIDO", "Chamado já está em atendimento.");
  if (c.osId) {
    const os = await db.ordemServico.findFirst({ where: { id: c.osId }, select: { status: true } });
    if (os && os.status !== "AGENDADA") throw new ErroDominio("INVALIDO", "A OS deste chamado já foi iniciada; não é possível trocar o técnico.");
  }
  const t = await db.usuario.findFirst({ where: { id: tecnicoId, ativo: true, perfis: { has: "TECNICO" } }, select: { id: true } });
  if (!t) throw new ErroDominio("INVALIDO", "Escolha um técnico ativo.");
  await exigirAptoParaCampo(ctx.empresaId, tecnicoId, agora);
  await prisma.$transaction(async (tx) => {
    // Guarda: só despacha se ninguém mudou o chamado desde a leitura (evita OS duplicada).
    const r = await tx.chamado.updateMany({
      where: { id, empresaId: ctx.empresaId, status: { in: ["ABERTO", "DESPACHADO"] }, osId: c.osId },
      data: { tecnicoId, status: "DESPACHADO", despachadoEm: agora },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "O chamado foi alterado durante o despacho. Confira e tente novamente.");
    let osId = c.osId;
    if (!osId) {
      // Atendimento de plantão precisa de cliente para virar OS; sem cadastro, a OS fica para depois.
      if (c.clienteId) {
        const os = await criarOSInterna(tx, ctx.empresaId, {
          tipo: "ATENDIMENTO", titulo: `Plantão #${c.numero}: ${c.sintoma}`.slice(0, 120), descricao: c.sintoma,
          clienteId: c.clienteId, imovelId: c.imovelId ?? undefined, tecnicoId, agendadaPara: agora, chamadoId: c.id, criadoPorId: ctx.usuarioId,
        });
        osId = os.id;
      }
    } else {
      await tx.ordemServico.updateMany({ where: { id: osId, status: "AGENDADA" }, data: { tecnicoId } });
    }
    if (osId !== c.osId) await tx.chamado.update({ where: { id }, data: { osId } });
  });
}

/** Atualiza só se o chamado ainda é do técnico e está no estado esperado (evita sobrescrever cancelamento ou redespacho). */
async function transicao(ctx: Contexto, id: string, de: ("DESPACHADO" | "A_CAMINHO" | "NO_LOCAL")[], data: Record<string, unknown>) {
  const r = await prisma.chamado.updateMany({ where: { id, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, status: { in: de } }, data });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "O chamado foi alterado. Atualize a tela.");
}

async function doTecnico(ctx: Contexto, id: string) {
  const c = await dbDaEmpresa(ctx.empresaId).chamado.findFirst({ where: { id, tecnicoId: ctx.usuarioId } });
  if (!c) throw naoEncontrado("Chamado");
  return c;
}

export async function chamadoAtual(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).chamado.findFirst({ where: { tecnicoId: ctx.usuarioId, status: { in: [...ATIVOS] } }, orderBy: { prazoChegada: "asc" } });
}

export async function aceitarChamado(ctx: Contexto, id: string, agora = new Date()) {
  const c = await doTecnico(ctx, id);
  if (c.status !== "DESPACHADO") throw new ErroDominio("INVALIDO", "Este chamado não está aguardando aceite.");
  await transicao(ctx, id, ["DESPACHADO"], { status: "A_CAMINHO", aCaminhoEm: agora });
}

/** Devolve o chamado à fila (técnico não pode ir). */
export async function devolverChamado(ctx: Contexto, id: string) {
  const c = await doTecnico(ctx, id);
  if (c.status !== "DESPACHADO" && c.status !== "A_CAMINHO") throw new ErroDominio("INVALIDO", "Não é possível devolver o chamado neste momento.");
  await transicao(ctx, id, ["DESPACHADO", "A_CAMINHO"], { status: "ABERTO", tecnicoId: null, despachadoEm: null, aCaminhoEm: null });
}

const gps = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), precisao: z.number().min(0).max(100000).optional() });

export async function cheguei(ctx: Contexto, id: string, posicao: z.input<typeof gps> | null, agora = new Date()) {
  const c = await doTecnico(ctx, id);
  if (c.status !== "A_CAMINHO" && c.status !== "DESPACHADO") throw new ErroDominio("INVALIDO", "Aceite o chamado antes.");
  const p = posicao ? validar(gps, posicao) : null;
  // A posição da chegada fica separada do endereço do chamado (não substitui as coordenadas do imóvel).
  await transicao(ctx, id, ["A_CAMINHO", "DESPACHADO"], { status: "NO_LOCAL", chegadaEm: agora, aCaminhoEm: c.aCaminhoEm ?? agora, chegadaLat: p?.lat, chegadaLng: p?.lng });
}

export async function resolverChamado(ctx: Contexto, id: string, solucao: string, agora = new Date(), semAssinatura?: string) {
  const c = await doTecnico(ctx, id);
  if (c.status !== "NO_LOCAL") throw new ErroDominio("INVALIDO", "Registre a chegada antes de resolver.");
  const s = validar(z.string().trim().min(3, "Descreva o serviço realizado.").max(2000), solucao);
  const os = c.osId ? await prisma.ordemServico.findFirst({ where: { id: c.osId, empresaId: ctx.empresaId }, select: { status: true, assinaturaId: true } }) : null;
  const osAberta = os && (os.status === "AGENDADA" || os.status === "EM_EXECUCAO");
  // Mesma regra da OS: assinatura do cliente ou o motivo de não ter.
  if (osAberta && !os.assinaturaId && (semAssinatura ?? "").trim().length < 3) {
    throw new ErroDominio("INVALIDO", "Colete a assinatura na OS ou explique por que não foi possível.", { semAssinatura: "Explique por que não há assinatura." });
  }
  const relatorio = osAberta && !os.assinaturaId ? `${s}\n(Sem assinatura: ${semAssinatura!.trim()})` : s;
  await prisma.$transaction(async (tx) => {
    const r = await tx.chamado.updateMany({ where: { id, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, status: "NO_LOCAL" }, data: { status: "RESOLVIDO", resolvidoEm: agora, solucao: s } });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "O chamado foi alterado. Atualize a tela.");
    if (c.osId && osAberta) await concluirInterno(ctx.empresaId, c.osId, relatorio, agora, tx);
  });
}

export async function cancelarChamado(ctx: Contexto, id: string, motivo: string, agora = new Date()) {
  exigirPerfil(ctx, ...DESPACHAM);
  const m = validar(z.string().trim().min(3, "Informe o motivo.").max(500), motivo);
  const r = await dbDaEmpresa(ctx.empresaId).chamado.updateMany({ where: { id, status: { in: ["ABERTO", ...ATIVOS] } }, data: { status: "CANCELADO", canceladoEm: agora, motivoCancelamento: m } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Chamado não está aberto.");
}

/** Técnico com o app aberto informa a posição (usada no despacho). */
export async function registrarPosicao(ctx: Contexto, posicao: z.input<typeof gps>, agora = new Date()) {
  exigirPerfil(ctx, "TECNICO");
  const p = validar(gps, posicao);
  await prisma.posicaoTecnico.upsert({
    where: { tecnicoId: ctx.usuarioId },
    create: { tecnicoId: ctx.usuarioId, empresaId: ctx.empresaId, lat: p.lat, lng: p.lng, precisao: p.precisao, em: agora },
    update: { lat: p.lat, lng: p.lng, precisao: p.precisao, em: agora },
  });
}

const GEREM_ESCALA = ["ENGENHEIRO"] as const;

const plantao = z
  .object({ tecnicoId: z.string().min(1), inicio: z.date(), fim: z.date(), observacao: z.string().trim().max(200).optional() })
  .refine((p) => p.fim > p.inicio, "O fim do plantão precisa ser depois do início.")
  .refine((p) => p.fim.getTime() - p.inicio.getTime() <= 7 * 86_400_000, "Plantão de no máximo 7 dias.");

export async function definirPlantao(ctx: Contexto, entrada: z.input<typeof plantao>) {
  exigirPerfil(ctx, ...GEREM_ESCALA);
  const d = validar(plantao, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.usuario.findFirst({ where: { id: d.tecnicoId, ativo: true, perfis: { has: "TECNICO" } }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Escolha um técnico ativo.");
  await exigirAptoParaCampo(ctx.empresaId, d.tecnicoId, d.inicio);
  return db.escalaPlantao.create({ data: { ...d, empresaId: ctx.empresaId, criadoPorId: ctx.usuarioId } });
}

export async function trocarPlantao(ctx: Contexto, escalaId: string, novoTecnicoId: string, motivo: string) {
  exigirPerfil(ctx, ...GEREM_ESCALA);
  const m = validar(z.string().trim().min(3, "Informe o motivo da troca.").max(200), motivo);
  const db = dbDaEmpresa(ctx.empresaId);
  const e = await db.escalaPlantao.findFirst({ where: { id: escalaId } });
  if (!e) throw naoEncontrado("Plantão");
  if (!(await db.usuario.findFirst({ where: { id: novoTecnicoId, ativo: true, perfis: { has: "TECNICO" } }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Escolha um técnico ativo.");
  if (novoTecnicoId === e.tecnicoId) throw new ErroDominio("INVALIDO", "Escolha outro técnico.");
  await exigirAptoParaCampo(ctx.empresaId, novoTecnicoId, new Date(Math.max(e.inicio.getTime(), Date.now())));
  await db.escalaPlantao.update({ where: { id: escalaId }, data: { tecnicoId: novoTecnicoId, substituiuId: e.tecnicoId, motivoTroca: m } });
}

export async function listarEscala(ctx: Contexto, de: Date, ate: Date) {
  const lista = await dbDaEmpresa(ctx.empresaId).escalaPlantao.findMany({ where: { fim: { gt: de }, inicio: { lt: ate } }, orderBy: { inicio: "asc" } });
  const n = await nomes(ctx, [...new Set(lista.flatMap((e) => [e.tecnicoId, e.substituiuId].filter((x): x is string => Boolean(x))))]);
  return lista.map((e) => ({ ...e, tecnico: n[e.tecnicoId], substituiu: e.substituiuId ? n[e.substituiuId] : null }));
}

/** Indicadores do plantão no período (pela data de chegada). */
export async function metricasPlantao(ctx: Contexto, de: Date, ate: Date) {
  const chegados = await dbDaEmpresa(ctx.empresaId).chamado.findMany({ where: { chegadaEm: { gte: de, lt: ate } } });
  const tempos = chegados.map((c) => minutosChegada(c.abertoEm, c.chegadaEm!));
  const dentro = chegados.filter((c) => c.chegadaEm! <= c.prazoChegada).length;
  const porBairro: Record<string, number> = {};
  for (const c of chegados) porBairro[c.bairro ?? "Sem bairro"] = (porBairro[c.bairro ?? "Sem bairro"] ?? 0) + 1;
  return {
    atendidos: chegados.length,
    chegadaMediaMin: tempos.length ? Math.round(tempos.reduce((a, b) => a + b, 0) / tempos.length) : null,
    dentroDoPrazo: chegados.length ? dentro / chegados.length : null,
    porBairro,
  };
}
