import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { hojeIso, limitesDia } from "@/lib/datas";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";

/**
 * Ponto GERENCIAL: hora do servidor, GPS opcional, correção só com justificativa e aprovação.
 * Não substitui o ponto oficial (Portaria 671/2021) até validação com contador.
 */
export type Tipo = "ENTRADA" | "SAIDA_INTERVALO" | "VOLTA_INTERVALO" | "SAIDA";

const SEGUINTES: Record<Tipo | "NADA", Tipo[]> = {
  NADA: ["ENTRADA"],
  SAIDA: ["ENTRADA"],
  ENTRADA: ["SAIDA_INTERVALO", "SAIDA"],
  VOLTA_INTERVALO: ["SAIDA", "SAIDA_INTERVALO"],
  SAIDA_INTERVALO: ["VOLTA_INTERVALO"],
};

/** Jornada aberta há mais que isso é considerada esquecida (próxima marcação vira ENTRADA). */
const JORNADA_MAX_MS = 18 * 3_600_000;

const GEREM = ["ENGENHEIRO"] as const;
const podeVerOutros = (ctx: Contexto) => temPerfil(ctx.perfis, "DONO", ...GEREM);

function dia(d: string) {
  try {
    return limitesDia(d);
  } catch {
    throw new ErroDominio("INVALIDO", "Data inválida.");
  }
}

function exigirVer(ctx: Contexto, usuarioId: string) {
  if (usuarioId !== ctx.usuarioId && !podeVerOutros(ctx)) throw new ErroDominio("PROIBIDO", "Você só vê o seu ponto.");
}

async function ultima(empresaId: string, usuarioId: string) {
  return dbDaEmpresa(empresaId).marcacaoPonto.findFirst({ where: { usuarioId, anuladaEm: null }, orderBy: { em: "desc" } });
}

export async function opcoesMarcacao(ctx: Contexto, agora = new Date()): Promise<Tipo[]> {
  const u = await ultima(ctx.empresaId, ctx.usuarioId);
  if (!u || agora.getTime() - u.em.getTime() > JORNADA_MAX_MS) return ["ENTRADA"];
  return SEGUINTES[u.tipo];
}

export async function proximaMarcacao(ctx: Contexto, agora = new Date()): Promise<Tipo> {
  return (await opcoesMarcacao(ctx, agora))[0];
}

const gps = z.object({
  tipo: z.enum(["ENTRADA", "SAIDA_INTERVALO", "VOLTA_INTERVALO", "SAIDA"]).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  precisaoM: z.number().int().min(0).max(100_000).optional(),
});

export async function marcarPonto(ctx: Contexto, e: z.input<typeof gps>, agora = new Date()) {
  const d = validar(gps, e);
  // Trava por pessoa: duplo toque ou duas abas não geram marcação dupla.
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"ponto:" + ctx.usuarioId}))`;
    const u = await tx.marcacaoPonto.findFirst({ where: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, anuladaEm: null }, orderBy: { em: "desc" } });
    if (u && agora.getTime() - u.em.getTime() < 60_000) throw new ErroDominio("INVALIDO", "Marcação registrada há instantes. Aguarde um minuto para a próxima.");
    const opcoes: Tipo[] = !u || agora.getTime() - u.em.getTime() > JORNADA_MAX_MS ? ["ENTRADA"] : SEGUINTES[u.tipo];
    const tipo = d.tipo ?? opcoes[0];
    if (!opcoes.includes(tipo)) throw new ErroDominio("INVALIDO", "Esta marcação não segue a sequência da anterior. Solicite correção caso tenha esquecido alguma.");
    return tx.marcacaoPonto.create({
      data: { empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, tipo, em: agora, latitude: d.latitude, longitude: d.longitude, precisaoM: d.precisaoM },
    });
  });
}

type Marca = { id: string; tipo: Tipo; em: Date; origem: string };

/** Agrupa marcações em jornadas (cada uma começa numa ENTRADA) e soma minutos trabalhados. */
function jornadas(marcas: Marca[]) {
  const lista: { dia: string; marcas: Marca[]; trabalhadoMin: number }[] = [];
  let atual: (typeof lista)[number] | null = null;
  let aberto: Date | null = null;
  for (const m of marcas) {
    if (!atual && m.tipo !== "ENTRADA") continue; // continuação de jornada do dia anterior
    if (m.tipo === "ENTRADA" || !atual) {
      atual = { dia: hojeIso(m.em), marcas: [], trabalhadoMin: 0 };
      lista.push(atual);
      aberto = null;
    }
    atual.marcas.push(m);
    if (m.tipo === "ENTRADA" || m.tipo === "VOLTA_INTERVALO") aberto = m.em;
    else if (aberto) {
      atual.trabalhadoMin += Math.round((m.em.getTime() - aberto.getTime()) / 60_000);
      aberto = null;
    }
  }
  return lista;
}

async function marcasEntre(empresaId: string, usuarioId: string, ini: Date, fim: Date) {
  // Busca 18 h a mais para fechar jornadas que viram a meia-noite.
  return dbDaEmpresa(empresaId).marcacaoPonto.findMany({
    where: { usuarioId, anuladaEm: null, em: { gte: new Date(ini.getTime() - JORNADA_MAX_MS), lt: new Date(fim.getTime() + JORNADA_MAX_MS) } },
    orderBy: { em: "asc" },
    select: { id: true, tipo: true, em: true, origem: true },
  });
}

async function jornadaEmpresa(empresaId: string) {
  return (await dbDaEmpresa(empresaId).empresa.findFirst({ select: { jornadaDiariaMin: true, percHoraExtra: true } })) ?? { jornadaDiariaMin: 480, percHoraExtra: 50 };
}

export async function pontoDoDia(ctx: Contexto, usuarioId: string, diaIso: string) {
  exigirVer(ctx, usuarioId);
  const { ini, fim } = dia(diaIso);
  const [marcas, emp] = await Promise.all([marcasEntre(ctx.empresaId, usuarioId, ini, fim), jornadaEmpresa(ctx.empresaId)]);
  const doDia = jornadas(marcas).filter((j) => j.dia === diaIso);
  const trabalhadoMin = doDia.reduce((s, j) => s + j.trabalhadoMin, 0);
  return { marcacoes: doDia.flatMap((j) => j.marcas), trabalhadoMin, extraMin: Math.max(0, trabalhadoMin - emp.jornadaDiariaMin) };
}

const sobreposicaoMin = (a0: Date, a1: Date, b0: Date, b1: Date) => Math.max(0, Math.round((Math.min(a1.getTime(), b1.getTime()) - Math.max(a0.getTime(), b0.getTime())) / 60_000));

/** Espelho do período: dias, extras e plantão separado (sobreaviso e acionamento). */
export async function espelho(ctx: Contexto, usuarioId: string, de: string, ate: string) {
  exigirVer(ctx, usuarioId);
  return espelhoInterno(ctx.empresaId, usuarioId, de, ate);
}

/** Espelho sem checagem de perfil (uso interno: indicadores do dono). */
export async function espelhoInterno(empresaId: string, usuarioId: string, de: string, ate: string) {
  const r = (await espelhosInternos(empresaId, [usuarioId], de, ate)).get(usuarioId);
  if (!r) throw naoEncontrado("Pessoa");
  return r;
}

type Espelho = {
  nome: string;
  jornadaDiariaMin: number;
  dias: { dia: string; marcas: Marca[]; trabalhadoMin: number; extraMin: number; incompleto: boolean }[];
  totais: { trabalhadoMin: number; extraMin: number; sobreavisoMin: number; acionadoMin: number; extraCentavos: number | null };
};

/** Espelho de várias pessoas com 5 consultas no total (painel do dono). */
export async function espelhosInternos(empresaId: string, usuarioIds: string[], de: string, ate: string): Promise<Map<string, Espelho>> {
  const ini = dia(de).ini;
  const fim = dia(ate).fim;
  if (fim <= ini) throw new ErroDominio("INVALIDO", "O fim do período precisa ser depois do início.");
  if (fim.getTime() - ini.getTime() > 62 * 86_400_000) throw new ErroDominio("INVALIDO", "Período de no máximo 62 dias.");
  const saida = new Map<string, Espelho>();
  if (!usuarioIds.length) return saida;
  const db = dbDaEmpresa(empresaId);
  const [todasMarcas, emp, usuarios, escalas, chamados] = await Promise.all([
    db.marcacaoPonto.findMany({
      where: { usuarioId: { in: usuarioIds }, anuladaEm: null, em: { gte: new Date(ini.getTime() - JORNADA_MAX_MS), lt: new Date(fim.getTime() + JORNADA_MAX_MS) } },
      orderBy: { em: "asc" },
      select: { id: true, tipo: true, em: true, origem: true, usuarioId: true },
    }),
    jornadaEmpresa(empresaId),
    db.usuario.findMany({ where: { id: { in: usuarioIds } }, select: { id: true, nome: true, custoHoraCentavos: true } }),
    db.escalaPlantao.findMany({ where: { tecnicoId: { in: usuarioIds }, fim: { gt: ini }, inicio: { lt: fim } } }),
    db.chamado.findMany({ where: { tecnicoId: { in: usuarioIds }, despachadoEm: { gte: ini, lt: fim }, resolvidoEm: { not: null } }, select: { tecnicoId: true, despachadoEm: true, resolvidoEm: true } }),
  ]);
  for (const usuario of usuarios) {
    const marcas = todasMarcas.filter((m) => m.usuarioId === usuario.id).map((m) => ({ id: m.id, tipo: m.tipo, em: m.em, origem: m.origem }));
    const dias = jornadas(marcas)
      .filter((j) => j.dia >= de && j.dia <= ate)
      .reduce<Record<string, { dia: string; marcas: Marca[]; trabalhadoMin: number }>>((acc, j) => {
        const d = (acc[j.dia] ??= { dia: j.dia, marcas: [], trabalhadoMin: 0 });
        d.marcas.push(...j.marcas);
        d.trabalhadoMin += j.trabalhadoMin;
        return acc;
      }, {});
    const lista = Object.values(dias).map((d) => ({ ...d, extraMin: Math.max(0, d.trabalhadoMin - emp.jornadaDiariaMin), incompleto: d.marcas.length % 2 === 1 }));
    const trabalhadoMin = lista.reduce((s, d) => s + d.trabalhadoMin, 0);
    const extraMin = lista.reduce((s, d) => s + d.extraMin, 0);
    const sobreavisoMin = escalas.filter((e) => e.tecnicoId === usuario.id).reduce((s, e) => s + sobreposicaoMin(e.inicio, e.fim, ini, fim), 0);
    const acionadoMin = chamados.filter((c) => c.tecnicoId === usuario.id).reduce((s, c) => s + sobreposicaoMin(c.despachadoEm!, c.resolvidoEm!, ini, fim), 0);
    const extraCentavos = usuario.custoHoraCentavos != null ? Math.round((extraMin / 60) * usuario.custoHoraCentavos * (1 + emp.percHoraExtra / 100)) : null;
    saida.set(usuario.id, { nome: usuario.nome, jornadaDiariaMin: emp.jornadaDiariaMin, dias: lista, totais: { trabalhadoMin, extraMin, sobreavisoMin, acionadoMin, extraCentavos } });
  }
  return saida;
}

const pedido = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("INCLUIR"), usuarioId: z.string().min(1).optional(), tipo: z.enum(["ENTRADA", "SAIDA_INTERVALO", "VOLTA_INTERVALO", "SAIDA"]), em: z.date(), justificativa: z.string().trim().min(5, "Explique o motivo.").max(300) }),
  z.object({ acao: z.literal("ANULAR"), marcacaoId: z.string().min(1), justificativa: z.string().trim().min(5, "Explique o motivo.").max(300) }),
]);

export async function pedirCorrecao(ctx: Contexto, e: z.input<typeof pedido>, agora = new Date()) {
  const d = validar(pedido, e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (d.acao === "INCLUIR") {
    const usuarioId = d.usuarioId ?? ctx.usuarioId;
    exigirVer(ctx, usuarioId);
    if (d.em > agora) throw new ErroDominio("INVALIDO", "Horário no futuro.");
    if (agora.getTime() - d.em.getTime() > 62 * 86_400_000) throw new ErroDominio("INVALIDO", "Correção de no máximo 62 dias atrás.");
    if (!(await db.usuario.findFirst({ where: { id: usuarioId }, select: { id: true } }))) throw naoEncontrado("Pessoa");
    if (await db.correcaoPonto.findFirst({ where: { usuarioId, acao: "INCLUIR", tipo: d.tipo, em: d.em, status: "PENDENTE" }, select: { id: true } })) throw new ErroDominio("CONFLITO", "Já existe um pedido igual aguardando.");
    return db.correcaoPonto.create({ data: { empresaId: ctx.empresaId, usuarioId, acao: "INCLUIR", tipo: d.tipo, em: d.em, justificativa: d.justificativa, pedidoPor: ctx.usuarioId } });
  }
  const m = await db.marcacaoPonto.findFirst({ where: { id: d.marcacaoId, anuladaEm: null } });
  if (!m) throw naoEncontrado("Marcação");
  exigirVer(ctx, m.usuarioId);
  if (await db.correcaoPonto.findFirst({ where: { marcacaoId: m.id, status: "PENDENTE" }, select: { id: true } })) throw new ErroDominio("CONFLITO", "Já existe um pedido aguardando para esta marcação.");
  return db.correcaoPonto.create({ data: { empresaId: ctx.empresaId, usuarioId: m.usuarioId, acao: "ANULAR", marcacaoId: m.id, justificativa: d.justificativa, pedidoPor: ctx.usuarioId } });
}

/** Gestor aprova ou recusa. Quem pediu não aprova o próprio pedido (exceto o dono). */
export async function decidirCorrecao(ctx: Contexto, id: string, aprovar: boolean, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const db = dbDaEmpresa(ctx.empresaId);
  const c = await db.correcaoPonto.findFirst({ where: { id } });
  if (!c) throw naoEncontrado("Correção");
  if (!ctx.perfis.includes("DONO") && (c.pedidoPor === ctx.usuarioId || c.usuarioId === ctx.usuarioId)) throw new ErroDominio("PROIBIDO", "Outra pessoa precisa aprovar esta correção.");
  await prisma.$transaction(async (tx) => {
    const r = await tx.correcaoPonto.updateMany({ where: { id, empresaId: ctx.empresaId, status: "PENDENTE" }, data: { status: aprovar ? "APROVADA" : "RECUSADA", decididoPor: ctx.usuarioId, decididoEm: agora } });
    if (r.count === 0) throw new ErroDominio("CONFLITO", "Correção já decidida.");
    if (!aprovar) return;
    if (c.acao === "INCLUIR") {
      await tx.marcacaoPonto.create({ data: { empresaId: ctx.empresaId, usuarioId: c.usuarioId, tipo: c.tipo!, em: c.em!, origem: "CORRECAO", correcaoId: c.id } });
    } else {
      const a = await tx.marcacaoPonto.updateMany({ where: { id: c.marcacaoId!, empresaId: ctx.empresaId, anuladaEm: null }, data: { anuladaEm: agora, anuladaPor: ctx.usuarioId, motivoAnulacao: c.justificativa } });
      if (a.count === 0) throw new ErroDominio("CONFLITO", "Marcação já anulada.");
    }
  });
}

export async function correcoesPendentes(ctx: Contexto) {
  exigirPerfil(ctx, ...GEREM);
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.correcaoPonto.findMany({ where: { status: "PENDENTE" }, orderBy: { criadoEm: "asc" } });
  const marcas = await db.marcacaoPonto.findMany({ where: { id: { in: lista.map((c) => c.marcacaoId).filter((x): x is string => Boolean(x)) } } });
  const nomes = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: [...new Set(lista.flatMap((c) => [c.usuarioId, c.pedidoPor]))] } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return lista.map((c) => ({ ...c, nome: nomes[c.usuarioId], pedidoPorNome: nomes[c.pedidoPor], marcacao: marcas.find((m) => m.id === c.marcacaoId) ?? null }));
}

export async function minhasCorrecoes(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).correcaoPonto.findMany({ where: { usuarioId: ctx.usuarioId }, orderBy: { criadoEm: "desc" }, take: 10 });
}
