import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { IndicadorMeta } from "@/generated/prisma/client";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { diasUteisDoMes, mediana, progressoMeta, type DiasUteis, type Progresso } from "@/lib/metas-calculo";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { limitesMes } from "./comissoes";
import { naoEncontrado, proibido, validar } from "./erros";
import { diasDoPrazo } from "./configuracao";

/** Indicadores comerciais com meta. FATURAMENTO usa a tabela Meta (R$); os outros, MetaIndicador. */
export const INDICADORES_COMERCIAIS = ["FATURAMENTO", "CONTRATOS", "VISITAS", "PROPOSTAS", "AGENDAMENTOS"] as const;
export type IndicadorComercial = (typeof INDICADORES_COMERCIAIS)[number];

export const ROTULO_INDICADOR: Record<IndicadorComercial, string> = {
  FATURAMENTO: "Vendas fechadas (R$)",
  CONTRATOS: "Vendas fechadas (qtd)",
  VISITAS: "Visitas realizadas",
  PROPOSTAS: "Propostas enviadas",
  AGENDAMENTOS: "Visitas agendadas para o externo",
};

/** O que cada tipo de vendedor acompanha, na ordem do painel. */
const DO_EXTERNO: IndicadorComercial[] = ["FATURAMENTO", "VISITAS", "PROPOSTAS", "CONTRATOS"];
const DO_INTERNO: IndicadorComercial[] = ["AGENDAMENTOS", "PROPOSTAS", "FATURAMENTO", "CONTRATOS"];

const GERENCIAM = ["GESTOR_COMERCIAL"] as const;
const QTD_COMERCIAIS: IndicadorMeta[] = ["VISITAS", "PROPOSTAS", "CONTRATOS", "AGENDAMENTOS"];
const mesValido = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês no formato AAAA-MM.");

export function mesAnterior(m: string) {
  const [a, mm] = m.split("-").map(Number);
  return mm === 1 ? `${a - 1}-12` : `${a}-${String(mm - 1).padStart(2, "0")}`;
}

type Vendedor = { id: string; nome: string; tipo: "EXTERNO" | "INTERNO" };

export type CartaoMeta = { indicador: IndicadorComercial; titulo: string; dinheiro: boolean; progresso: Progresso };

export type DesempenhoVendedor = Vendedor & {
  cartoes: CartaoMeta[];
  /** proposta → venda no mês */
  taxaFechamento: number | null;
  /** interno: das visitas que agendou e já passaram, quantas aconteceram */
  comparecimento: number | null;
  /** interno: mediana do tempo até a 1ª resposta ao lead, em minutos */
  respostaLeadMin: number | null;
  respostaNoPrazo: number | null;
  /** potência solar vendida no mês (kWp) */
  kwpVendidos: number;
};


/** Busca o mês inteiro em poucas consultas e calcula todos os vendedores em memória. */
async function calcularMes(empresaId: string, mes: string, agora: Date) {
  validar(mesValido, mes);
  const { ini, fim } = limitesMes(mes);
  const db = dbDaEmpresa(empresaId);
  const [empresa, usuarios, metasR$, metasQtd, aprovados, enviados, visitasFeitas, agendadas, leads, leadsPerdidos, recusados] = await Promise.all([
    db.empresa.findFirst({ select: { toleranciaRitmoPct: true } }),
    db.usuario.findMany({ where: { ativo: true, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] } }, select: { id: true, nome: true, perfis: true }, orderBy: { nome: "asc" } }),
    db.meta.findMany({ where: { mes }, select: { vendedorId: true, valorCentavos: true } }),
    db.metaIndicador.findMany({ where: { mes, indicador: { in: QTD_COMERCIAIS } }, select: { usuarioId: true, indicador: true, valor: true } }),
    db.orcamento.findMany({
      where: { status: "APROVADO", aprovadoEm: { gte: ini, lt: fim } },
      select: { vendedorId: true, opcaoAprovadaId: true, opcoes: { select: { id: true, potenciaKwp: true, itens: { select: { quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } },
    }),
    db.orcamento.findMany({ where: { enviadoEm: { gte: ini, lt: fim } }, select: { vendedorId: true } }),
    db.visita.findMany({ where: { status: "FEITA", checkoutEm: { gte: ini, lt: fim } }, select: { vendedorId: true } }),
    db.visita.findMany({ where: { agendadaPorId: { not: null }, criadaEm: { gte: ini, lt: fim } }, select: { agendadaPorId: true, vendedorId: true, agendadaPara: true, status: true } }),
    db.lead.findMany({ where: { atribuidoEm: { gte: ini, lt: fim }, responsavelId: { not: null } }, select: { responsavelId: true, atribuidoEm: true, respondidoEm: true, prazoResposta: true, criadoEm: true } }),
    db.lead.findMany({ where: { status: "PERDIDO", criadoEm: { gte: ini, lt: fim } }, select: { motivoPerda: true } }),
    db.orcamento.findMany({ where: { status: "RECUSADO", recusadoEm: { gte: ini, lt: fim } }, select: { motivo: true } }),
  ]);
  const dias = diasUteisDoMes(mes, agora);
  const tol = empresa?.toleranciaRitmoPct ?? 10;
  const totalAprovado = (o: (typeof aprovados)[number]) => totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos;
  // Potência solar vendida (kWp) da opção aprovada; arredonda em 2 casas para não acumular erro de ponto flutuante.
  const kwp = (xs: typeof aprovados) => Math.round(xs.reduce((s, o) => s + (o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.potenciaKwp ?? 0), 0) * 100) / 100;

  const realizado = (u: string): Record<IndicadorComercial, number> => {
    const meus = aprovados.filter((o) => o.vendedorId === u);
    return {
      FATURAMENTO: meus.reduce((s, o) => s + totalAprovado(o), 0),
      CONTRATOS: meus.length,
      VISITAS: visitasFeitas.filter((v) => v.vendedorId === u).length,
      PROPOSTAS: enviados.filter((o) => o.vendedorId === u).length,
      AGENDAMENTOS: agendadas.filter((v) => v.agendadaPorId === u && v.vendedorId !== u).length,
    };
  };
  const meta = (u: string, i: IndicadorComercial) =>
    i === "FATURAMENTO" ? metasR$.find((m) => m.vendedorId === u)?.valorCentavos ?? 0 : metasQtd.find((m) => m.usuarioId === u && m.indicador === i)?.valor ?? 0;

  const vendedores: DesempenhoVendedor[] = usuarios.map((u) => {
    const tipo = u.perfis.includes("VENDEDOR_EXTERNO") ? ("EXTERNO" as const) : ("INTERNO" as const);
    const r = realizado(u.id);
    const cartoes = (tipo === "EXTERNO" ? DO_EXTERNO : DO_INTERNO).map((i) => ({
      indicador: i,
      titulo: ROTULO_INDICADOR[i],
      dinheiro: i === "FATURAMENTO",
      progresso: progressoMeta({ meta: meta(u.id, i), realizado: r[i], dias, toleranciaPct: tol }),
    }));
    const minhasAgendadas = agendadas.filter((v) => v.agendadaPorId === u.id && v.vendedorId !== u.id);
    const passadas = minhasAgendadas.filter((v) => v.status !== "AGENDADA" || v.agendadaPara < agora);
    const meusLeads = leads.filter((l) => l.responsavelId === u.id && l.respondidoEm);
    const tempos = meusLeads.map((l) => (l.respondidoEm!.getTime() - (l.atribuidoEm ?? l.criadoEm).getTime()) / 60_000);
    return {
      id: u.id,
      nome: u.nome,
      tipo,
      cartoes,
      kwpVendidos: kwp(aprovados.filter((o) => o.vendedorId === u.id)),
      taxaFechamento: r.PROPOSTAS > 0 ? r.CONTRATOS / r.PROPOSTAS : null,
      comparecimento: passadas.length ? passadas.filter((v) => v.status === "FEITA").length / passadas.length : null,
      respostaLeadMin: tipo === "INTERNO" ? mediana(tempos) : null,
      respostaNoPrazo: tipo === "INTERNO" && meusLeads.length ? meusLeads.filter((l) => !l.prazoResposta || l.respondidoEm! <= l.prazoResposta).length / meusLeads.length : null,
    };
  });

  const agrupar = (xs: (string | null)[]) =>
    [...xs.reduce((m, x) => m.set(x?.trim() || "Sem motivo informado", (m.get(x?.trim() || "Sem motivo informado") ?? 0) + 1), new Map<string, number>())]
      .map(([motivo, quantidade]) => ({ motivo, quantidade }))
      .sort((a, b) => b.quantidade - a.quantidade);

  return {
    mes,
    dias,
    tol,
    vendedores,
    totais: { leads: leads.length, visitas: visitasFeitas.length, propostas: enviados.length, vendas: aprovados.length, faturamento: aprovados.reduce((s, o) => s + totalAprovado(o), 0), kwp: kwp(aprovados) },
    perdas: { leads: agrupar(leadsPerdidos.map((l) => l.motivoPerda)), orcamentos: agrupar(recusados.map((o) => o.motivo)) },
    metas: { reais: metasR$, quantidade: metasQtd },
  };
}

/** Dashboard de um vendedor. O próprio vendedor vê o seu; gestor comercial e diretoria veem qualquer um. */
export async function desempenhoVendedor(ctx: Contexto, mes: string, usuarioId = ctx.usuarioId, agora = new Date()) {
  if (usuarioId !== ctx.usuarioId && !temPerfil(ctx.perfis, "DONO", ...GERENCIAM)) throw proibido();
  const r = await calcularMes(ctx.empresaId, mes, agora);
  const v = r.vendedores.find((x) => x.id === usuarioId);
  if (!v) throw naoEncontrado("Vendedor");
  return { ...v, dias: r.dias, mes };
}

export type TotalIndicador = { indicador: IndicadorComercial; titulo: string; dinheiro: boolean; progresso: Progresso };

/** Dashboard do gestor: meta da empresa (soma das metas), cada vendedor, funil e perdas. */
export async function painelComercial(ctx: Contexto, mes: string, agora = new Date()) {
  exigirPerfil(ctx, ...GERENCIAM);
  const r = await calcularMes(ctx.empresaId, mes, agora);
  const somar = (i: IndicadorComercial) =>
    r.vendedores.reduce((acc, v) => {
      const c = v.cartoes.find((x) => x.indicador === i);
      return c ? { meta: acc.meta + c.progresso.meta, realizado: acc.realizado + c.progresso.realizado } : acc;
    }, { meta: 0, realizado: 0 });
  // Total da empresa: todas as vendas do mês (inclusive de quem saiu ou não é mais vendedor) contra todas as metas do mês.
  const t0 = r.totais;
  const realEmpresa: Partial<Record<IndicadorComercial, number>> = { FATURAMENTO: t0.faturamento, CONTRATOS: t0.vendas, VISITAS: t0.visitas, PROPOSTAS: t0.propostas };
  const metaEmpresa = (i: IndicadorComercial) =>
    i === "FATURAMENTO" ? r.metas.reais.reduce((a, m) => a + m.valorCentavos, 0) : r.metas.quantidade.filter((m) => m.indicador === i).reduce((a, m) => a + m.valor, 0);
  const empresa: TotalIndicador[] = (["FATURAMENTO", "VISITAS", "PROPOSTAS", "CONTRATOS", "AGENDAMENTOS"] as const).map((i) => {
    const s = { meta: metaEmpresa(i), realizado: realEmpresa[i] ?? somar(i).realizado };
    return { indicador: i, titulo: ROTULO_INDICADOR[i], dinheiro: i === "FATURAMENTO", progresso: progressoMeta({ ...s, dias: r.dias, toleranciaPct: r.tol }) };
  });
  const t = r.totais;
  // Saúde do funil: propostas em aberto (valor da opção recomendada), ciclo de venda e ticket médio.
  const { ini, fim } = limitesMes(mes);
  const db = dbDaEmpresa(ctx.empresaId);
  const [emAberto, fechados, diasParada] = await Promise.all([
    db.orcamento.findMany({ where: { status: "ENVIADO" }, select: { enviadoEm: true, opcoes: { select: { nivel: true, itens: { select: { quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } } }),
    db.orcamento.findMany({ where: { status: "APROVADO", aprovadoEm: { gte: ini, lt: fim } }, select: { enviadoEm: true, criadoEm: true, aprovadoEm: true } }),
    diasDoPrazo(ctx.empresaId, "proposta.parada"),
  ]);
  const valorAberto = emAberto.reduce((s, o) => s + totaisOpcao((o.opcoes.find((x) => x.nivel === "RECOMENDADA") ?? o.opcoes[0])?.itens ?? []).totalCentavos, 0);
  const parados = emAberto.filter((o) => o.enviadoEm && agora.getTime() - o.enviadoEm.getTime() > diasParada * 86_400_000).length;
  const saude = {
    ticketMedioCentavos: t.vendas ? Math.round(t.faturamento / t.vendas) : null,
    propostasAbertas: emAberto.length,
    valorAbertoCentavos: valorAberto,
    kwpVendidos: t.kwp,
    propostasParadas: parados,
    diasPropostaParada: diasParada,
    cicloVendaDias: mediana(fechados.map((o) => Math.max(0, (o.aprovadoEm!.getTime() - (o.enviadoEm ?? o.criadoEm).getTime()) / 86_400_000))),
    conversao: t.propostas ? t.vendas / t.propostas : null,
  };
  const etapa = (nome: string, quantidade: number, anterior: number | null) => ({ nome, quantidade, conversao: anterior ? quantidade / anterior : null });
  return {
    mes,
    dias: r.dias,
    empresa,
    vendedores: r.vendedores,
    funil: [etapa("Leads recebidos", t.leads, null), etapa("Visitas realizadas", t.visitas, t.leads), etapa("Propostas enviadas", t.propostas, t.visitas), etapa("Vendas fechadas", t.vendas, t.propostas)],
    perdas: r.perdas,
    saude,
  };
}

export type DiasDoMes = DiasUteis;

const valoresMeta = z.object({
  FATURAMENTO: z.number().int().min(0).max(2_147_483_647).optional(),
  CONTRATOS: z.number().int().min(0).max(100_000).optional(),
  VISITAS: z.number().int().min(0).max(100_000).optional(),
  PROPOSTAS: z.number().int().min(0).max(100_000).optional(),
  AGENDAMENTOS: z.number().int().min(0).max(100_000).optional(),
});

/** Define as metas do mês de um vendedor. Valor vazio mantém; zero remove a meta. */
export async function definirMetas(ctx: Contexto, mes: string, usuarioId: string, entrada: z.input<typeof valoresMeta>) {
  exigirPerfil(ctx, ...GERENCIAM);
  validar(mesValido, mes);
  const d = validar(valoresMeta, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.usuario.findFirst({ where: { id: usuarioId, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] } }, select: { id: true } }))) throw naoEncontrado("Vendedor");
  await prisma.$transaction(async (tx) => {
    if (d.FATURAMENTO !== undefined) {
      if (d.FATURAMENTO === 0) await tx.meta.deleteMany({ where: { empresaId: ctx.empresaId, vendedorId: usuarioId, mes } });
      else await tx.meta.upsert({ where: { vendedorId_mes: { vendedorId: usuarioId, mes } }, create: { empresaId: ctx.empresaId, vendedorId: usuarioId, mes, valorCentavos: d.FATURAMENTO }, update: { valorCentavos: d.FATURAMENTO } });
    }
    for (const i of ["CONTRATOS", "VISITAS", "PROPOSTAS", "AGENDAMENTOS"] as const) {
      const v = d[i];
      if (v === undefined) continue;
      if (v === 0) await tx.metaIndicador.deleteMany({ where: { empresaId: ctx.empresaId, usuarioId, mes, indicador: i } });
      else await tx.metaIndicador.upsert({ where: { usuarioId_mes_indicador: { usuarioId, mes, indicador: i } }, create: { empresaId: ctx.empresaId, usuarioId, mes, indicador: i, valor: v }, update: { valor: v } });
    }
  });
}

/** Copia as metas do mês anterior para quem ainda não tem meta no mês. Retorna quantas foram copiadas. */
export async function copiarMetasDoMesAnterior(ctx: Contexto, mes: string): Promise<number> {
  exigirPerfil(ctx, ...GERENCIAM);
  validar(mesValido, mes);
  const antes = mesAnterior(mes);
  const db = dbDaEmpresa(ctx.empresaId);
  const [r$Antes, qtdAntes, r$Agora, qtdAgora] = await Promise.all([
    db.meta.findMany({ where: { mes: antes } }),
    db.metaIndicador.findMany({ where: { mes: antes, indicador: { in: QTD_COMERCIAIS } } }),
    db.meta.findMany({ where: { mes }, select: { vendedorId: true } }),
    db.metaIndicador.findMany({ where: { mes, indicador: { in: QTD_COMERCIAIS } }, select: { usuarioId: true, indicador: true } }),
  ]);
  const novasR$ = r$Antes.filter((m) => !r$Agora.some((x) => x.vendedorId === m.vendedorId));
  const novasQtd = qtdAntes.filter((m) => !qtdAgora.some((x) => x.usuarioId === m.usuarioId && x.indicador === m.indicador));
  await prisma.$transaction([
    prisma.meta.createMany({ data: novasR$.map((m) => ({ empresaId: ctx.empresaId, vendedorId: m.vendedorId, mes, valorCentavos: m.valorCentavos })) }),
    prisma.metaIndicador.createMany({ data: novasQtd.map((m) => ({ empresaId: ctx.empresaId, usuarioId: m.usuarioId, mes, indicador: m.indicador as IndicadorMeta, valor: m.valor })) }),
  ]);
  return novasR$.length + novasQtd.length;
}
