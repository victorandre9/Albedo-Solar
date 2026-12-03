import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { enderecoTexto, linkRota } from "@/lib/rota";
import { digitosTelefone } from "@/lib/telefone";
import { exigirPerfil, type Contexto } from "./contexto";
import { filtroCarteira } from "./carteira";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { limitesDia } from "@/lib/datas";

const VISITAM = ["VENDEDOR_EXTERNO", "VENDEDOR_INTERNO", "GESTOR_COMERCIAL"] as const;

/** Externos para quem o usuário pode agendar visita (lista do formulário). */
export async function externosParaAgendar(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const todos = ctx.perfis.includes("DONO") || ctx.perfis.includes("GESTOR_COMERCIAL");
  if (!todos && !ctx.perfis.includes("VENDEDOR_INTERNO")) return [];
  return db.usuario.findMany({
    where: { ativo: true, perfis: { has: "VENDEDOR_EXTERNO" }, ...(todos ? {} : { apoiadoPor: { some: { internoId: ctx.usuarioId } } }) },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
}

const nova = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  agendadaPara: z.date({ error: "Informe data e hora." }),
  objetivo: z.string().trim().min(2, "Informe o objetivo da visita.").max(200),
  /** Vendedor externo que fará a visita (o interno agenda para o externo que apoia). Vazio: quem agenda. */
  paraVendedorId: z.string().min(1).optional(),
});

export async function agendarVisita(ctx: Contexto, entrada: z.input<typeof nova>) {
  exigirPerfil(ctx, ...VISITAM);
  const d = validar(nova, entrada);
  if (d.agendadaPara.getTime() < Date.now() - 12 * 3_600_000) throw new ErroDominio("INVALIDO", "A visita não pode ser agendada no passado.", { agendadaPara: "Escolha uma data futura." });
  const db = dbDaEmpresa(ctx.empresaId);
  const { paraVendedorId, ...dados } = d;
  const vendedorId = paraVendedorId ?? ctx.usuarioId;
  if (vendedorId !== ctx.usuarioId) await podeAgendarPara(ctx, vendedorId);
  const cliente = await db.cliente.findFirst({ where: { AND: [{ id: d.clienteId }, await filtroCarteira(ctx)] }, include: { imoveis: { select: { id: true }, take: 1 } } });
  if (!cliente) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  return db.visita.create({ data: { ...dados, imovelId: d.imovelId ?? cliente.imoveis[0]?.id, empresaId: ctx.empresaId, vendedorId, agendadaPorId: ctx.usuarioId } });
}

/** Gestor e diretoria agendam para qualquer externo; o interno, só para o externo que apoia. */
async function podeAgendarPara(ctx: Contexto, externoId: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const externo = await db.usuario.findFirst({ where: { id: externoId, ativo: true, perfis: { has: "VENDEDOR_EXTERNO" } }, select: { id: true } });
  if (!externo) throw new ErroDominio("INVALIDO", "Escolha um vendedor externo ativo.", { paraVendedorId: "Escolha um vendedor externo." });
  if (ctx.perfis.includes("DONO") || ctx.perfis.includes("GESTOR_COMERCIAL")) return;
  const apoio = await db.apoioVendedor.findFirst({ where: { internoId: ctx.usuarioId, externoId }, select: { id: true } });
  if (!apoio) throw new ErroDominio("PROIBIDO", "Você só pode agendar para os vendedores externos que apoia.");
}

/** Agenda do dia do vendedor, em ordem de horário, com link de rota pelos endereços. */
export async function visitasDoDia(ctx: Contexto, dia: string) {
  const { ini, fim } = limitesDia(dia);
  const visitas = await dbDaEmpresa(ctx.empresaId).visita.findMany({
    where: { vendedorId: ctx.usuarioId, agendadaPara: { gte: ini, lt: fim }, status: { not: "CANCELADA" } },
    include: { cliente: { select: { id: true, nome: true, whatsapp: true, telefone: true } }, imovel: true },
    orderBy: { agendadaPara: "asc" },
  });
  const pendentes = visitas.filter((v) => v.status === "AGENDADA" && v.imovel);
  return { visitas, rota: linkRota(pendentes.map((v) => enderecoTexto(v.imovel!))) };
}

async function minha(ctx: Contexto, id: string) {
  const v = await dbDaEmpresa(ctx.empresaId).visita.findFirst({ where: { id, vendedorId: ctx.usuarioId } });
  if (!v) throw naoEncontrado("Visita");
  return v;
}

const gps = z.object({
  lat: z.number().min(-90, "Latitude inválida.").max(90, "Latitude inválida."),
  lng: z.number().min(-180, "Longitude inválida.").max(180, "Longitude inválida."),
  precisao: z.number().min(0).max(100_000).optional(),
});

export async function fazerCheckin(ctx: Contexto, id: string, entrada: z.input<typeof gps>, agora = new Date()) {
  const v = await minha(ctx, id);
  if (v.checkinEm || v.status !== "AGENDADA") throw new ErroDominio("INVALIDO", "Check-in já feito nesta visita.");
  const d = validar(gps, entrada);
  await prisma.visita.update({ where: { id }, data: { checkinEm: agora, checkinLat: d.lat, checkinLng: d.lng, checkinPrecisao: d.precisao } });
}

export async function concluirVisita(ctx: Contexto, id: string, resultado: string, agora = new Date()) {
  const v = await minha(ctx, id);
  if (v.status !== "AGENDADA") throw new ErroDominio("INVALIDO", "Visita já encerrada.");
  const r = validar(z.string().trim().min(2, "Informe o resultado da visita.").max(1000), resultado);
  await prisma.visita.update({ where: { id }, data: { status: "FEITA", checkoutEm: agora, resultado: r, checkinEm: v.checkinEm ?? agora } });
}

export async function cancelarVisita(ctx: Contexto, id: string) {
  const v = await minha(ctx, id);
  if (v.status !== "AGENDADA") throw new ErroDominio("INVALIDO", "Visita já encerrada.");
  await prisma.visita.update({ where: { id }, data: { status: "CANCELADA" } });
}

/** Para o gestor: visitas por vendedor no dia, feitas e tempo em cliente. */
export async function relatorioVisitas(ctx: Contexto, dia: string) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const { ini, fim } = limitesDia(dia);
  const visitas = await dbDaEmpresa(ctx.empresaId).visita.findMany({
    where: { agendadaPara: { gte: ini, lt: fim }, status: { not: "CANCELADA" } },
    include: { vendedor: { select: { id: true, nome: true } }, cliente: { select: { nome: true } } },
    orderBy: { agendadaPara: "asc" },
  });
  const por = new Map<string, { vendedorId: string; nome: string; agendadas: number; feitas: number; minutosEmCliente: number; visitas: typeof visitas }>();
  for (const v of visitas) {
    const x = por.get(v.vendedorId) ?? { vendedorId: v.vendedorId, nome: v.vendedor.nome, agendadas: 0, feitas: 0, minutosEmCliente: 0, visitas: [] };
    x.agendadas += 1;
    x.visitas.push(v);
    if (v.status === "FEITA") {
      x.feitas += 1;
      if (v.checkinEm && v.checkoutEm) x.minutosEmCliente += Math.round((v.checkoutEm.getTime() - v.checkinEm.getTime()) / 60_000);
    }
    por.set(v.vendedorId, x);
  }
  return [...por.values()].sort((a, b) => b.feitas - a.feitas);
}

const rapido = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  whatsapp: z.string().trim().max(30).optional(),
  bairro: z.string().trim().max(60).optional(),
  linhaId: z.string().min(1).optional(),
  mensagem: z.string().trim().max(2000).optional(),
});

/**
 * Novo negócio na rua: cria o cliente já na carteira do vendedor e registra a origem
 * como lead convertido (entra nos indicadores de origem e conversão).
 */
export async function novoNegocioRapido(ctx: Contexto, entrada: z.input<typeof rapido>) {
  exigirPerfil(ctx, ...VISITAM);
  const d = validar(rapido, entrada);
  const whatsapp = d.whatsapp ? digitosTelefone(d.whatsapp) || null : null;
  if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 11)) throw new ErroDominio("INVALIDO", "WhatsApp com DDD: 10 ou 11 dígitos.", { whatsapp: "WhatsApp com DDD." });
  if (d.linhaId && !(await dbDaEmpresa(ctx.empresaId).linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  return prisma.$transaction(async (tx) => {
    const cliente = await tx.cliente.create({
      data: { empresaId: ctx.empresaId, nome: d.nome, whatsapp, origem: "OUTRO", donoId: ctx.usuarioId, observacoes: d.mensagem },
    });
    const agora = new Date();
    const lead = await tx.lead.create({
      data: {
        empresaId: ctx.empresaId, nome: d.nome, whatsapp, origem: "OUTRO", bairro: d.bairro, linhaId: d.linhaId, mensagem: d.mensagem,
        status: "CONVERTIDO", responsavelId: ctx.usuarioId, atribuidoEm: agora, respondidoEm: agora, clienteId: cliente.id,
      },
    });
    await tx.leadEvento.create({ data: { empresaId: ctx.empresaId, leadId: lead.id, tipo: "CONVERTIDO", usuarioId: ctx.usuarioId, detalhe: "Prospecção em campo" } });
    return { cliente, lead };
  });
}
