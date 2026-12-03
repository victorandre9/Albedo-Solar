import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { somarPrazo } from "@/lib/prazos";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { instrumentoValido } from "./ferramentas";
import { criarOrcamento } from "./orcamentos";

export const TIPOS_LAUDO = [
  { valor: "SPDA", rotulo: "SPDA (para-raios)", prazo: "laudo.spda.validade" },
  { valor: "TERMOGRAFIA", rotulo: "Termografia", prazo: "laudo.termografia.validade" },
  { valor: "NR10_PRONTUARIO", rotulo: "Prontuário NR-10", prazo: "laudo.nr10.validade" },
  { valor: "ATERRAMENTO", rotulo: "Aterramento", prazo: "laudo.aterramento.validade" },
  { valor: "INSTALACOES", rotulo: "Instalações elétricas", prazo: "laudo.instalacoes.validade" },
  { valor: "OUTRO", rotulo: "Outro", prazo: "laudo.instalacoes.validade" },
] as const;
export type TipoLaudo = (typeof TIPOS_LAUDO)[number]["valor"];
export const rotuloLaudo = (t: string) => TIPOS_LAUDO.find((x) => x.valor === t)?.rotulo ?? t;

/** Itens iniciais do checklist por tipo (cada empresa edita os seus). Referências a validar com o engenheiro. */
const MODELOS: Record<TipoLaudo, string[]> = {
  SPDA: ["Captores íntegros e fixos", "Descidas contínuas e sem emendas soltas", "Conexões e caixas de inspeção acessíveis", "Equipotencialização presente", "Sinais de corrosão", "Resistência de aterramento medida"],
  TERMOGRAFIA: ["Quadro geral inspecionado", "Quadros de distribuição inspecionados", "Barramentos e conexões", "Disjuntores e cabos", "Carga no momento da inspeção registrada"],
  NR10_PRONTUARIO: ["Diagramas unifilares atualizados", "Especificação dos EPCs e EPIs", "Procedimentos de trabalho", "Certificados de treinamento da equipe", "Relatório de inspeções e medições"],
  ATERRAMENTO: ["Haste e conexões visíveis", "Continuidade do condutor de proteção", "Resistência de aterramento medida", "Equipotencialização"],
  INSTALACOES: ["Quadro com identificação dos circuitos", "Dispositivo DR instalado", "DPS instalado", "Condutores dimensionados", "Tomadas no padrão", "Aterramento presente"],
  OUTRO: ["Inspeção visual geral"],
};

const ESCRITORIO = ["ENGENHEIRO"] as const;
/** Quem preenche em campo. */
const PREENCHEM = ["ENGENHEIRO", "TECNICO"] as const;

export async function modeloLaudo(ctx: Contexto, tipo: TipoLaudo) {
  const db = dbDaEmpresa(ctx.empresaId);
  const chave = `LAUDO_${tipo}`;
  if ((await db.modeloChecklistItem.count({ where: { tipo: chave } })) === 0) {
    await db.modeloChecklistItem.createMany({ data: MODELOS[tipo].map((texto, ordem) => ({ empresaId: ctx.empresaId, tipo: chave, texto, ordem })) });
  }
  return db.modeloChecklistItem.findMany({ where: { tipo: chave, ativo: true }, orderBy: { ordem: "asc" } });
}

const novo = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  tipo: z.enum(["SPDA", "TERMOGRAFIA", "NR10_PRONTUARIO", "ATERRAMENTO", "INSTALACOES", "OUTRO"]),
  titulo: z.string().trim().max(120).optional(),
  dataInspecao: z.date(),
  valorCentavos: z.number().int().min(0).max(2_000_000_000).optional(),
  osId: z.string().min(1).optional(),
  renovacaoDeId: z.string().min(1).optional(),
});

export async function criarLaudo(ctx: Contexto, e: z.input<typeof novo>) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const d = validar(novo, e);
  const db = dbDaEmpresa(ctx.empresaId);
  const cliente = await db.cliente.findFirst({ where: { id: d.clienteId }, select: { nome: true } });
  if (!cliente) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  if (d.osId && !(await db.ordemServico.findFirst({ where: { id: d.osId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "OS não é deste cliente.");
  if (d.renovacaoDeId && !(await db.laudo.findFirst({ where: { id: d.renovacaoDeId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Laudo anterior inválido.");
  return prisma.$transaction(async (tx) => {
    const { proximoNumeroLaudo } = await tx.empresa.update({ where: { id: ctx.empresaId }, data: { proximoNumeroLaudo: { increment: 1 } }, select: { proximoNumeroLaudo: true } });
    return tx.laudo.create({
      data: { ...d, titulo: d.titulo || `${rotuloLaudo(d.tipo)} – ${cliente.nome}`.slice(0, 120), valorCentavos: d.valorCentavos ?? 0, empresaId: ctx.empresaId, numero: proximoNumeroLaudo - 1, responsavelId: ctx.usuarioId },
    });
  });
}

export async function obterLaudo(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const l = await db.laudo.findFirst({ where: { id } });
  if (!l) throw naoEncontrado("Laudo");
  const [modelo, cliente, imovel, responsavel, instrumentos, art] = await Promise.all([
    modeloLaudo(ctx, l.tipo),
    db.cliente.findFirst({ where: { id: l.clienteId }, select: { id: true, nome: true, documento: true } }),
    l.imovelId ? db.imovel.findFirst({ where: { id: l.imovelId } }) : db.imovel.findFirst({ where: { clienteId: l.clienteId }, orderBy: { criadoEm: "asc" } }),
    db.usuario.findFirst({ where: { id: l.responsavelId }, select: { nome: true } }),
    db.ferramenta.findMany({ where: { tipo: "INSTRUMENTO", estado: { not: "BAIXADO" } }, select: { id: true, nome: true, codigo: true, numeroSerie: true, calibracaoValidaAte: true, certificado: true, calibravel: true, estado: true }, orderBy: { nome: "asc" } }),
    l.artId ? db.art.findFirst({ where: { id: l.artId } }) : null,
  ]);
  return { ...l, checklist: l.checklist as Resposta[], medicoes: l.medicoes as Medicao[], modelo, cliente, imovel, responsavel: responsavel?.nome ?? "—", instrumentos, art };
}

export type Resposta = { itemId: string; texto: string; resultado: "OK" | "NC" | "NA"; obs?: string };
export type Medicao = { descricao: string; valor: string; unidade?: string; instrumentoId?: string };

const inspecao = z.object({
  checklist: z.array(z.object({ itemId: z.string().min(1), resultado: z.enum(["OK", "NC", "NA"]), obs: z.string().trim().max(300).optional() })).max(80),
  medicoes: z.array(z.object({ descricao: z.string().trim().min(1).max(120), valor: z.string().trim().min(1).max(30), unidade: z.string().trim().max(15).optional(), instrumentoId: z.string().min(1).optional() })).max(60),
  conclusao: z.enum(["CONFORME", "CONFORME_COM_RESSALVAS", "NAO_CONFORME"]).optional(),
  parecer: z.string().trim().max(4000).optional(),
  recomendacoes: z.string().trim().max(4000).optional(),
  fotoIds: z.array(z.string().min(1)).max(30).optional(),
});

export async function salvarInspecao(ctx: Contexto, id: string, e: z.input<typeof inspecao>) {
  exigirPerfil(ctx, ...PREENCHEM);
  const d = validar(inspecao, e);
  const db = dbDaEmpresa(ctx.empresaId);
  const l = await db.laudo.findFirst({ where: { id } });
  if (!l) throw naoEncontrado("Laudo");
  if (l.status !== "RASCUNHO") throw new ErroDominio("INVALIDO", "Laudo emitido não pode ser alterado. Emita um novo laudo.");
  const modelo = await modeloLaudo(ctx, l.tipo);
  const checklist: Resposta[] = d.checklist.map((r) => {
    const m = modelo.find((x) => x.id === r.itemId);
    if (!m) throw new ErroDominio("INVALIDO", "Item de checklist inválido.");
    return { ...r, texto: m.texto };
  });
  const ids = [...new Set(d.medicoes.map((m) => m.instrumentoId).filter((x): x is string => Boolean(x)))];
  if (ids.length && (await db.ferramenta.count({ where: { id: { in: ids }, tipo: "INSTRUMENTO" } })) !== ids.length) throw new ErroDominio("INVALIDO", "Instrumento inválido.");
  if (d.fotoIds?.length && (await db.arquivo.count({ where: { id: { in: d.fotoIds } } })) !== d.fotoIds.length) throw new ErroDominio("INVALIDO", "Foto inválida.");
  const r = await db.laudo.updateMany({
    where: { id, status: "RASCUNHO" },
    data: { checklist, medicoes: d.medicoes, conclusao: d.conclusao, parecer: d.parecer, recomendacoes: d.recomendacoes, ...(d.fotoIds ? { fotoIds: d.fotoIds } : {}) },
  });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Laudo emitido não pode ser alterado. Emita um novo laudo.");
}

/** Emite: exige conclusão e parecer; instrumentos usados precisam estar calibrados na data da inspeção. */
export async function emitirLaudo(ctx: Contexto, id: string, agora = new Date()) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const db = dbDaEmpresa(ctx.empresaId);
  const l = await db.laudo.findFirst({ where: { id } });
  if (!l) throw naoEncontrado("Laudo");
  if (l.status !== "RASCUNHO") throw new ErroDominio("INVALIDO", "Laudo já emitido ou cancelado.");
  if (!l.conclusao || !l.parecer) throw new ErroDominio("INVALIDO", "Preencha a conclusão e o parecer antes de emitir.");
  if (l.conclusao !== "CONFORME" && !l.recomendacoes) throw new ErroDominio("INVALIDO", "Laudo com ressalvas ou não conforme precisa de recomendações.");
  for (const m of l.medicoes as Medicao[]) {
    if (m.instrumentoId && !(await instrumentoValido(ctx, m.instrumentoId, l.dataInspecao))) {
      const f = await db.ferramenta.findFirst({ where: { id: m.instrumentoId }, select: { nome: true, codigo: true } });
      throw new ErroDominio("INVALIDO", `${f?.nome ?? "Instrumento"} (${f?.codigo ?? "?"}) sem calibração válida na data da inspeção.`);
    }
  }
  const chave = TIPOS_LAUDO.find((t) => t.valor === l.tipo)!.prazo;
  const pz = await db.prazo.findFirst({ where: { chave } });
  const validoAte = somarPrazo(l.dataInspecao, pz ?? { valor: 12, unidade: "MESES" });
  // só emite se a inspeção não mudou desde a validação acima
  const r = await db.laudo.updateMany({ where: { id, status: "RASCUNHO", medicoes: { equals: l.medicoes as Prisma.InputJsonValue } }, data: { status: "EMITIDO", emitidoEm: agora, validoAte, responsavelId: ctx.usuarioId } });
  if (r.count === 0) throw new ErroDominio("CONFLITO", "O laudo foi alterado ou já foi emitido. Confira e tente novamente.");
}

export async function cancelarLaudo(ctx: Contexto, id: string) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const r = await dbDaEmpresa(ctx.empresaId).laudo.updateMany({ where: { id, status: "RASCUNHO" }, data: { status: "CANCELADO" } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Só rascunho pode ser cancelado.");
}

export async function listarLaudos(ctx: Contexto, f: { status?: "RASCUNHO" | "EMITIDO" | "CANCELADO" } = {}) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.laudo.findMany({ where: f.status ? { status: f.status } : { status: { not: "CANCELADO" } }, orderBy: { numero: "desc" }, take: 200 });
  const clientes = await db.cliente.findMany({ where: { id: { in: [...new Set(lista.map((l) => l.clienteId))] } }, select: { id: true, nome: true } });
  return lista.map((l) => ({ ...l, cliente: clientes.find((c) => c.id === l.clienteId)?.nome ?? "—" }));
}

/** Carteira de vencimentos: laudos emitidos vencendo em 30/60/90 dias (e vencidos há até 90) sem renovação feita. */
export async function carteiraVencimentos(ctx: Contexto, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  const D = 86_400_000;
  const lista = await db.laudo.findMany({ where: { status: "EMITIDO", validoAte: { gte: new Date(agora.getTime() - 90 * D), lte: new Date(agora.getTime() + 90 * D) } }, orderBy: { validoAte: "asc" } });
  const renovados = new Set((await db.laudo.findMany({ where: { renovacaoDeId: { in: lista.map((l) => l.id) }, status: { not: "CANCELADO" } }, select: { renovacaoDeId: true } })).map((r) => r.renovacaoDeId));
  const propostas = await db.orcamento.findMany({ where: { id: { in: lista.map((l) => l.propostaRenovacaoId).filter((x): x is string => Boolean(x)) } }, select: { id: true, status: true, numero: true } });
  const clientes = await db.cliente.findMany({ where: { id: { in: [...new Set(lista.map((l) => l.clienteId))] } }, select: { id: true, nome: true, telefone: true } });
  const itens = lista.filter((l) => !renovados.has(l.id)).map((l) => ({
    ...l,
    cliente: clientes.find((c) => c.id === l.clienteId),
    proposta: propostas.find((p) => p.id === l.propostaRenovacaoId) ?? null,
    dias: Math.ceil((l.validoAte!.getTime() - agora.getTime()) / D),
  }));
  return {
    vencidos: itens.filter((i) => i.dias < 0),
    ate30: itens.filter((i) => i.dias >= 0 && i.dias <= 30),
    ate60: itens.filter((i) => i.dias > 30 && i.dias <= 60),
    ate90: itens.filter((i) => i.dias > 60),
    valorEmRisco: itens.reduce((s, i) => s + i.valorCentavos, 0),
  };
}

/** Gera (ou reaproveita) o orçamento de renovação do laudo. */
export async function gerarRenovacao(ctx: Contexto, id: string) {
  exigirPerfil(ctx, "ENGENHEIRO", "GESTOR_COMERCIAL");
  const db = dbDaEmpresa(ctx.empresaId);
  const l = await db.laudo.findFirst({ where: { id, status: "EMITIDO" } });
  if (!l) throw naoEncontrado("Laudo");
  if (l.propostaRenovacaoId) {
    const atual = await db.orcamento.findFirst({ where: { id: l.propostaRenovacaoId, status: { in: ["RASCUNHO", "ENVIADO", "APROVADO"] } } });
    if (atual) return atual;
  }
  const linha = await db.linhaServico.findFirst({ where: { tipo: "LAUDO_TECNICO" }, select: { id: true } });
  const item = l.itemCatalogoId && (await db.itemCatalogo.findFirst({ where: { id: l.itemCatalogoId, ativo: true }, select: { id: true } }))
    ? { itemCatalogoId: l.itemCatalogoId, quantidade: 1 }
    : { descricao: `Renovação: ${rotuloLaudo(l.tipo)}`, quantidade: 1, precoUnitCentavos: l.valorCentavos };
  const orc = await criarOrcamento(ctx, {
    clienteId: l.clienteId, imovelId: l.imovelId ?? undefined, linhaId: linha?.id, titulo: `Renovação: ${l.titulo}`.slice(0, 120),
    observacoes: `Laudo nº ${l.numero} vence em ${l.validoAte?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
    opcoes: [{ nivel: "RECOMENDADA", nome: "Renovação do laudo", itens: [item] }],
  });
  const r = await db.laudo.updateMany({ where: { id, propostaRenovacaoId: l.propostaRenovacaoId }, data: { propostaRenovacaoId: orc.id } });
  if (r.count === 0) {
    // outro pedido chegou antes: descarta este rascunho e devolve o vencedor
    await db.orcamento.updateMany({ where: { id: orc.id, status: "RASCUNHO" }, data: { status: "CANCELADO" } });
    const vencedor = await db.laudo.findFirst({ where: { id }, select: { propostaRenovacaoId: true } });
    const atual = vencedor?.propostaRenovacaoId ? await db.orcamento.findFirst({ where: { id: vencedor.propostaRenovacaoId } }) : null;
    if (!atual) throw new ErroDominio("CONFLITO", "Tente novamente.");
    return atual;
  }
  return orc;
}
