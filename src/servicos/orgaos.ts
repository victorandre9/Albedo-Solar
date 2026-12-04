import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { somarPrazo } from "@/lib/prazos";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { diasDoPrazo } from "./configuracao";

const GEREM = ["ENGENHEIRO"] as const;
export const ORGAOS = [
  { valor: "CEMIG", rotulo: "CEMIG" }, { valor: "PREFEITURA", rotulo: "Prefeitura" }, { valor: "BOMBEIROS", rotulo: "Bombeiros" },
  { valor: "CREA", rotulo: "CREA" }, { valor: "OUTRO", rotulo: "Outro" },
] as const;
export const STATUS_PROCESSO = {
  ABERTO: "Protocolado", EM_ANALISE: "Em análise no órgão", EXIGENCIA: "Exigência (conosco)", APROVADO: "Aprovado", REPROVADO: "Reprovado", CANCELADO: "Cancelado",
} as const;
type Status = keyof typeof STATUS_PROCESSO;
const ABERTOS: Status[] = ["ABERTO", "EM_ANALISE", "EXIGENCIA"];
const ESPERANDO_ORGAO: Status[] = ["ABERTO", "EM_ANALISE"];

const novo = z.object({
  projetoId: z.string().min(1).optional(),
  clienteId: z.string().min(1).optional(),
  orgao: z.enum(["CEMIG", "PREFEITURA", "BOMBEIROS", "CREA", "OUTRO"]),
  tipo: z.string().trim().min(2, "Informe o que foi solicitado.").max(120),
  protocolo: z.string().trim().max(60).optional(),
}).refine((d) => d.projetoId || d.clienteId, { message: "Escolha a obra ou o cliente.", path: ["clienteId"] });

/** Prazo de resposta vem da configuração da empresa (por órgão). */
export async function abrirProcesso(ctx: Contexto, e: z.input<typeof novo>, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(novo, e);
  const db = dbDaEmpresa(ctx.empresaId);
  let clienteId = d.clienteId;
  if (d.projetoId) {
    const p = await db.projeto.findFirst({ where: { id: d.projetoId }, select: { clienteId: true } });
    if (!p) throw naoEncontrado("Obra");
    clienteId = p.clienteId;
  } else if (!(await db.cliente.findFirst({ where: { id: clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  const pz = await db.prazo.findFirst({ where: { chave: `orgao.${d.orgao.toLowerCase()}.resposta` } });
  const prazoResposta = somarPrazo(agora, pz ?? { valor: 30, unidade: "DIAS" });
  return prisma.$transaction(async (tx) => {
    const pr = await tx.processoOrgao.create({ data: { empresaId: ctx.empresaId, projetoId: d.projetoId, clienteId: clienteId!, orgao: d.orgao, tipo: d.tipo, protocolo: d.protocolo, abertoEm: agora, prazoResposta, criadoPor: ctx.usuarioId } });
    await tx.eventoProcesso.create({ data: { empresaId: ctx.empresaId, processoId: pr.id, status: "ABERTO", detalhe: d.protocolo ? `Protocolo ${d.protocolo}` : "Processo aberto", em: agora, usuarioId: ctx.usuarioId } });
    return pr;
  });
}

const mudanca = z.object({
  status: z.enum(["ABERTO", "EM_ANALISE", "EXIGENCIA", "APROVADO", "REPROVADO", "CANCELADO"]),
  detalhe: z.string().trim().min(1, "Descreva o que aconteceu.").max(500),
  protocolo: z.string().trim().max(60).optional(),
  parecerValidoAte: z.date().optional(),
});

export async function mudarStatusProcesso(ctx: Contexto, id: string, e: z.input<typeof mudanca>, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(mudanca, e);
  const pr = await dbDaEmpresa(ctx.empresaId).processoOrgao.findFirst({ where: { id } });
  if (!pr) throw naoEncontrado("Processo");
  const encerra = !ABERTOS.includes(d.status);
  // Reabertura de prazo: voltar a esperar o órgão recomeça a contagem.
  const pz = ESPERANDO_ORGAO.includes(d.status) && pr.status === "EXIGENCIA"
    ? await dbDaEmpresa(ctx.empresaId).prazo.findFirst({ where: { chave: `orgao.${pr.orgao.toLowerCase()}.resposta` } })
    : null;
  await prisma.$transaction(async (tx) => {
    const r = await tx.processoOrgao.updateMany({
      where: { id, empresaId: ctx.empresaId, status: { in: ABERTOS } },
      data: {
        status: d.status,
        ...(d.protocolo ? { protocolo: d.protocolo } : {}),
        ...(d.parecerValidoAte ? { parecerValidoAte: d.parecerValidoAte } : {}),
        ...(encerra ? { encerradoEm: agora } : {}),
        ...(ESPERANDO_ORGAO.includes(d.status) && pr.status === "EXIGENCIA" ? { prazoResposta: somarPrazo(agora, pz ?? { valor: 30, unidade: "DIAS" }) } : {}),
      },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "Processo já encerrado.");
    await tx.eventoProcesso.create({ data: { empresaId: ctx.empresaId, processoId: id, status: d.status, detalhe: d.detalhe, em: agora, usuarioId: ctx.usuarioId } });
  });
}

const diasEntre = (a: Date, b: Date) => Math.floor((b.getTime() - a.getTime()) / 86_400_000);

export async function listarProcessos(ctx: Contexto, f: { abertos?: boolean; orgao?: string } = {}, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.processoOrgao.findMany({
    where: { ...(f.abertos ? { status: { in: ABERTOS } } : {}), ...(f.orgao ? { orgao: f.orgao as "CEMIG" } : {}) },
    include: { eventos: { orderBy: { em: "desc" }, take: 1 } },
    orderBy: { abertoEm: "asc" },
    take: 300,
  });
  const [clientes, diasAviso] = await Promise.all([
    db.cliente.findMany({ where: { id: { in: [...new Set(lista.map((p) => p.clienteId))] } }, select: { id: true, nome: true } }),
    diasDoPrazo(ctx.empresaId, "alerta.vencimento"),
  ]);
  return lista
    .map((p) => {
      const desde = p.eventos[0]?.em ?? p.abertoEm;
      return {
        ...p,
        cliente: clientes.find((c) => c.id === p.clienteId)?.nome ?? "—",
        diasParado: diasEntre(desde, agora),
        atrasado: ABERTOS.includes(p.status) && p.status !== "EXIGENCIA" && p.prazoResposta != null && p.prazoResposta < agora,
        parecerVencendo: p.parecerValidoAte != null && p.parecerValidoAte.getTime() - agora.getTime() < diasAviso * 86_400_000,
      };
    })
    .sort((a, b) => Number(b.atrasado) - Number(a.atrasado) || b.diasParado - a.diasParado);
}

export async function obterProcesso(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const p = await db.processoOrgao.findFirst({ where: { id }, include: { eventos: { orderBy: { em: "asc" } } } });
  if (!p) throw naoEncontrado("Processo");
  const [cliente, projeto, usuarios] = await Promise.all([
    db.cliente.findFirst({ where: { id: p.clienteId }, select: { id: true, nome: true } }),
    p.projetoId ? db.projeto.findFirst({ where: { id: p.projetoId }, select: { id: true, numero: true, titulo: true } }) : null,
    db.usuario.findMany({ where: { id: { in: [...new Set(p.eventos.map((e) => e.usuarioId))] } }, select: { id: true, nome: true } }),
  ]);
  return { ...p, cliente, projeto, nomes: Object.fromEntries(usuarios.map((u) => [u.id, u.nome])) };
}

/**
 * Indicador "dias parados em órgão externo": tempo esperando o órgão (protocolado/em análise)
 * separado do tempo em exigência (esperando a empresa ou o cliente), por órgão, no período.
 */
export async function diasParadosPorOrgao(ctx: Contexto, de: Date, ate: Date) {
  const lista = await dbDaEmpresa(ctx.empresaId).processoOrgao.findMany({
    where: { abertoEm: { lt: ate }, OR: [{ encerradoEm: null }, { encerradoEm: { gt: de } }] },
    include: { eventos: { orderBy: { em: "asc" } } },
  });
  const acc = new Map<string, { orgao: string; msOrgao: number; msNossos: number; processos: number }>();
  for (const p of lista) {
    const a = acc.get(p.orgao) ?? { orgao: p.orgao, msOrgao: 0, msNossos: 0, processos: 0 };
    a.processos += 1;
    p.eventos.forEach((ev, i) => {
      const fim = p.eventos[i + 1]?.em ?? (ABERTOS.includes(ev.status) ? ate : ev.em);
      const ms = Math.max(0, Math.min(fim.getTime(), ate.getTime()) - Math.max(ev.em.getTime(), de.getTime()));
      if (ESPERANDO_ORGAO.includes(ev.status)) a.msOrgao += ms;
      else if (ev.status === "EXIGENCIA") a.msNossos += ms;
    });
    acc.set(p.orgao, a);
  }
  return [...acc.values()].map((a) => ({ orgao: a.orgao, processos: a.processos, diasOrgao: Math.round(a.msOrgao / 86_400_000), diasNossos: Math.round(a.msNossos / 86_400_000) }));
}
