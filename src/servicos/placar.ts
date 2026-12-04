import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { IndicadorEmpresa } from "@/generated/prisma/client";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { diasUteisDoMes, lerIndicador, mesesAte, type Leitura, type Sentido } from "@/lib/metas-calculo";
import type { Perfil } from "@/lib/perfis";
import { exigirDono, type Contexto } from "./contexto";
import { limitesMes } from "./comissoes";
import { minutosOS, movimentos } from "./financeiro";
import { retornosNaJanela } from "./ordens";
import { ErroDominio, proibido, validar } from "./erros";

/**
 * Placar de metas da liderança: realizado × meta em todas as áreas (financeiro, comercial, operação e desperdício),
 * nos últimos meses. Metas individuais (vendedores, técnicos, engenheiros) somam a meta da equipe;
 * metas gerais (receita, margem, tetos de custo e desperdício) são da diretoria.
 */

export const AREAS = ["FINANCEIRO", "COMERCIAL", "OPERACAO", "DESPERDICIO"] as const;
export type Area = (typeof AREAS)[number];
export const ROTULO_AREA: Record<Area, string> = { FINANCEIRO: "Financeiro", COMERCIAL: "Comercial", OPERACAO: "Operação", DESPERDICIO: "Desperdício" };

/** Quem vê o quê. Diretoria vê tudo. */
const AREAS_DO_PERFIL: Partial<Record<Perfil, Area[]>> = {
  DONO: [...AREAS],
  FINANCEIRO: ["FINANCEIRO", "DESPERDICIO"],
  GESTOR_COMERCIAL: ["COMERCIAL"],
  ENGENHEIRO: ["OPERACAO", "DESPERDICIO"],
};

export type Unidade = "REAIS" | "PCT" | "QTD";
export type PontoSerie = { mes: string; meta: number | null; realizado: number | null };
export type ItemPlacar = {
  chave: string;
  rotulo: string;
  detalhe: string;
  area: Area;
  unidade: Unidade;
  sentido: Sentido;
  /** soma ao longo do mês (valores e quantidades); percentuais não */
  acumula: boolean;
  serie: PontoSerie[];
  atual: Leitura;
};

type Def = { chave: string; rotulo: string; detalhe: string; area: Area; unidade: Unidade; sentido: Sentido; acumula: boolean };
const DEFS: Def[] = [
  { chave: "RECEITA", rotulo: "Receita", detalhe: "Serviços, obras entregues, contratos e laudos", area: "FINANCEIRO", unidade: "REAIS", sentido: "MAIOR", acumula: true },
  { chave: "MARGEM", rotulo: "Margem", detalhe: "Receita menos custos, sobre a receita", area: "FINANCEIRO", unidade: "PCT", sentido: "MAIOR", acumula: false },
  { chave: "RECORRENTE", rotulo: "Receita recorrente", detalhe: "Mensalidades dos contratos de manutenção", area: "FINANCEIRO", unidade: "REAIS", sentido: "MAIOR", acumula: false },
  { chave: "DESPESAS", rotulo: "Custos e despesas", detalhe: "Teto do mês: material, mão de obra, frota e fixas", area: "FINANCEIRO", unidade: "REAIS", sentido: "MENOR", acumula: true },
  { chave: "COMBUSTIVEL", rotulo: "Combustível", detalhe: "Teto de gasto com abastecimento", area: "FINANCEIRO", unidade: "REAIS", sentido: "MENOR", acumula: true },
  { chave: "VENDAS", rotulo: "Vendas fechadas (R$)", detalhe: "Orçamentos aprovados; meta = soma das metas dos vendedores", area: "COMERCIAL", unidade: "REAIS", sentido: "MAIOR", acumula: true },
  { chave: "CONTRATOS", rotulo: "Vendas fechadas (qtd)", detalhe: "Quantidade de orçamentos aprovados no mês", area: "COMERCIAL", unidade: "QTD", sentido: "MAIOR", acumula: true },
  { chave: "PROPOSTAS", rotulo: "Propostas enviadas", detalhe: "Orçamentos enviados ao cliente", area: "COMERCIAL", unidade: "QTD", sentido: "MAIOR", acumula: true },
  { chave: "VISITAS", rotulo: "Visitas realizadas", detalhe: "Visitas comerciais com check-in", area: "COMERCIAL", unidade: "QTD", sentido: "MAIOR", acumula: true },
  { chave: "OS_CONCLUIDAS", rotulo: "OS concluídas", detalhe: "Soma das metas dos técnicos (sem retornos)", area: "OPERACAO", unidade: "QTD", sentido: "MAIOR", acumula: true },
  { chave: "LAUDOS", rotulo: "Laudos emitidos", detalhe: "Soma das metas dos engenheiros", area: "OPERACAO", unidade: "QTD", sentido: "MAIOR", acumula: true },
  { chave: "CHEGADA", rotulo: "Plantão: chegada no prazo", detalhe: "Inclui chamados que venceram sem chegada", area: "OPERACAO", unidade: "PCT", sentido: "MAIOR", acumula: false },
  { chave: "DESPERDICIO", rotulo: "Custo de falhas e perdas", detalhe: "Teto: retrabalho, perdas de estoque, avarias e multas", area: "DESPERDICIO", unidade: "REAIS", sentido: "MENOR", acumula: true },
  { chave: "RETRABALHO", rotulo: "Retrabalho", detalhe: "Teto: OS do mês que voltaram em garantia na janela", area: "DESPERDICIO", unidade: "PCT", sentido: "MENOR", acumula: false },
];

/** Metas gerais definidas pela diretoria (o resto vem das metas individuais). */
export const METAS_GERAIS: { chave: IndicadorEmpresa; rotulo: string; unidade: "REAIS" | "PCT"; ajuda: string }[] = [
  { chave: "RECEITA", rotulo: "Receita do mês", unidade: "REAIS", ajuda: "Meta mínima de receita gerencial." },
  { chave: "MARGEM", rotulo: "Margem (%)", unidade: "PCT", ajuda: "Margem mínima sobre a receita." },
  { chave: "RECORRENTE", rotulo: "Receita recorrente", unidade: "REAIS", ajuda: "Mensalidades de contratos." },
  { chave: "DESPESAS", rotulo: "Teto de custos e despesas", unidade: "REAIS", ajuda: "Gasto máximo no mês." },
  { chave: "DESPERDICIO", rotulo: "Teto de falhas e perdas", unidade: "REAIS", ajuda: "Retrabalho, perdas de estoque, avarias e multas." },
  { chave: "RETRABALHO", rotulo: "Teto de retrabalho (%)", unidade: "PCT", ajuda: "OS que voltam em garantia." },
  { chave: "COMBUSTIVEL", rotulo: "Teto de combustível", unidade: "REAIS", ajuda: "Gasto máximo com abastecimento." },
];

const mesValido = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês no formato AAAA-MM.");

export function areasPermitidas(perfis: readonly Perfil[]): Area[] {
  const s = new Set<Area>();
  for (const p of perfis) for (const a of AREAS_DO_PERFIL[p] ?? []) s.add(a);
  return AREAS.filter((a) => s.has(a));
}

export type Desperdicio = { retrabalhoCentavos: number; retornos: number; perdasEstoqueCentavos: number; frotaEvitavelCentavos: number; ferramentasPerdidas: number };

/** Placar das áreas pedidas (só as que o perfil pode ver), nos 3 meses até `mes`. */
export async function placar(ctx: Contexto, mes: string, pedidas: readonly Area[] = AREAS, agora = new Date()) {
  validar(mesValido, mes);
  const areas = areasPermitidas(ctx.perfis).filter((a) => pedidas.includes(a));
  if (!areas.length) throw proibido();
  const meses = mesesAte(mes, 3);
  const ini = limitesMes(meses[0]).ini;
  // Realizado é o que já aconteceu: contas lançadas para depois de hoje ainda não contam.
  const fim = new Date(Math.max(ini.getTime() + 1, Math.min(limitesMes(mes).fim.getTime(), agora.getTime())));
  const db = dbDaEmpresa(ctx.empresaId);
  const tem = (a: Area) => areas.includes(a);
  const doMes = (d: Date | null | undefined) => (d ? meses.find((m) => { const l = limitesMes(m); return d >= l.ini && d < l.fim; }) ?? null : null);
  const contar = <T,>(xs: T[], data: (x: T) => Date | null | undefined, valor: (x: T) => number = () => 1) => {
    const r: Record<string, number> = Object.fromEntries(meses.map((m) => [m, 0]));
    for (const x of xs) { const m = doMes(data(x)); if (m) r[m] += valor(x); }
    return r;
  };

  const [gerais, empresa] = await Promise.all([
    db.metaEmpresa.findMany({ where: { mes: { in: meses } }, select: { mes: true, indicador: true, valor: true } }),
    db.empresa.findFirst({ select: { metaChegadaNoPrazoPct: true } }),
  ]);
  const metaGeral = (m: string, i: IndicadorEmpresa, pct = false) => {
    const v = gerais.find((g) => g.mes === m && g.indicador === i)?.valor;
    return v == null ? null : pct ? v / 100 : v;
  };
  const real: Record<string, Record<string, number | null>> = {};
  const metas: Record<string, Record<string, number | null>> = {};
  const por = (chave: string, r: Record<string, number | null>, mt: Record<string, number | null>) => { real[chave] = r; metas[chave] = mt; };
  const cadaMes = (f: (m: string) => number | null) => Object.fromEntries(meses.map((m) => [m, f(m)]));
  let desperdicio: Desperdicio | null = null;

  const tarefas: Promise<void>[] = [];

  if (tem("FINANCEIRO")) tarefas.push((async () => {
    const [mov, abast] = await Promise.all([movimentos(ctx.empresaId, ini, fim), db.abastecimento.findMany({ where: { em: { gte: ini, lt: fim } }, select: { em: true, valorCentavos: true } })]);
    por("COMBUSTIVEL", contar(abast, (x) => x.em, (x) => x.valorCentavos), cadaMes((m) => metaGeral(m, "COMBUSTIVEL")));
    const rec = contar(mov.filter((x) => x.tipo === "RECEITA"), (x) => x.data, (x) => x.valorCentavos);
    const cus = contar(mov.filter((x) => x.tipo === "CUSTO"), (x) => x.data, (x) => x.valorCentavos);
    const ctr = contar(mov.filter((x) => x.origem === "CONTRATO"), (x) => x.data, (x) => x.valorCentavos);
    por("RECEITA", rec, cadaMes((m) => metaGeral(m, "RECEITA")));
    por("MARGEM", cadaMes((m) => (rec[m] ? (rec[m]! - cus[m]!) / rec[m]! : null)), cadaMes((m) => metaGeral(m, "MARGEM", true)));
    por("RECORRENTE", ctr, cadaMes((m) => metaGeral(m, "RECORRENTE")));
    por("DESPESAS", cus, cadaMes((m) => metaGeral(m, "DESPESAS")));
  })());

  if (tem("COMERCIAL")) tarefas.push((async () => {
    const [metasR$, metasQtd, aprovados, enviados, visitas] = await Promise.all([
      db.meta.findMany({ where: { mes: { in: meses } }, select: { mes: true, valorCentavos: true } }),
      db.metaIndicador.findMany({ where: { mes: { in: meses }, indicador: { in: ["CONTRATOS", "PROPOSTAS", "VISITAS"] } }, select: { mes: true, indicador: true, valor: true } }),
      db.orcamento.findMany({
        where: { status: "APROVADO", aprovadoEm: { gte: ini, lt: fim } },
        select: { aprovadoEm: true, opcaoAprovadaId: true, opcoes: { select: { id: true, itens: { select: { quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } },
      }),
      db.orcamento.findMany({ where: { enviadoEm: { gte: ini, lt: fim } }, select: { enviadoEm: true } }),
      db.visita.findMany({ where: { status: "FEITA", checkoutEm: { gte: ini, lt: fim } }, select: { checkoutEm: true } }),
    ]);
    const somaQtd = (i: string) => cadaMes((m) => metasQtd.filter((x) => x.mes === m && x.indicador === i).reduce((s, x) => s + x.valor, 0) || null);
    por("VENDAS", contar(aprovados, (o) => o.aprovadoEm, (o) => totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos),
      cadaMes((m) => metasR$.filter((x) => x.mes === m).reduce((s, x) => s + x.valorCentavos, 0) || null));
    por("CONTRATOS", contar(aprovados, (o) => o.aprovadoEm), somaQtd("CONTRATOS"));
    por("PROPOSTAS", contar(enviados, (o) => o.enviadoEm), somaQtd("PROPOSTAS"));
    por("VISITAS", contar(visitas, (v) => v.checkoutEm), somaQtd("VISITAS"));
  })());

  if (tem("OPERACAO")) tarefas.push((async () => {
    const [metasQtd, concluidas, laudos, chamados] = await Promise.all([
      db.metaIndicador.findMany({ where: { mes: { in: meses }, indicador: { in: ["OS_CONCLUIDAS", "LAUDOS"] } }, select: { mes: true, indicador: true, valor: true } }),
      db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: ini, lt: fim }, tipo: { not: "RETORNO_GARANTIA" } }, select: { concluidaEm: true } }),
      db.laudo.findMany({ where: { status: "EMITIDO", emitidoEm: { gte: ini, lt: fim } }, select: { emitidoEm: true } }),
      // Chegaram no período, ou venceram o prazo no período sem ninguém chegar (contam como fora do prazo).
      db.chamado.findMany({ where: { OR: [{ chegadaEm: { gte: ini, lt: fim } }, { chegadaEm: null, status: { not: "CANCELADO" }, prazoChegada: { gte: ini, lt: fim } }] }, select: { chegadaEm: true, prazoChegada: true } }),
    ]);
    const somaQtd = (i: string) => cadaMes((m) => metasQtd.filter((x) => x.mes === m && x.indicador === i).reduce((s, x) => s + x.valor, 0) || null);
    por("OS_CONCLUIDAS", contar(concluidas, (o) => o.concluidaEm), somaQtd("OS_CONCLUIDAS"));
    por("LAUDOS", contar(laudos, (l) => l.emitidoEm), somaQtd("LAUDOS"));
    const chegaram = contar(chamados, (c) => c.chegadaEm ?? c.prazoChegada);
    const noPrazo = contar(chamados.filter((c) => c.chegadaEm && c.chegadaEm <= c.prazoChegada), (c) => c.chegadaEm);
    por("CHEGADA", cadaMes((m) => (chegaram[m] ? noPrazo[m]! / chegaram[m]! : null)), cadaMes(() => (empresa?.metaChegadaNoPrazoPct ?? 90) / 100));
  })());

  if (tem("DESPERDICIO")) tarefas.push((async () => {
    const [retornos, concluidas, ajustes, manut, cautelas, custosHora] = await Promise.all([
      db.ordemServico.findMany({ where: { tipo: "RETORNO_GARANTIA", status: { not: "CANCELADA" }, criadaEm: { gte: ini, lt: fim } }, select: { criadaEm: true, status: true, concluidaEm: true, iniciadaEm: true, duracaoMin: true, tecnicoId: true, itens: { select: { quantidade: true, custoUnitCentavos: true } } } }),
      db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: ini, lt: fim }, tipo: { not: "RETORNO_GARANTIA" } }, select: { id: true, concluidaEm: true } }),
      db.movimentoEstoque.findMany({ where: { tipo: "AJUSTE", quantidade: { lt: 0 }, em: { gte: ini, lt: fim } }, select: { em: true, quantidade: true, custoUnitCentavos: true, itemId: true } }),
      db.manutencaoVeiculo.findMany({ where: { tipo: { in: ["CORRETIVA", "AVARIA", "MULTA"] }, em: { gte: ini, lt: fim } }, select: { em: true, valorCentavos: true } }),
      db.cautelaFerramenta.findMany({ where: { devolvidaEm: { gte: limitesMes(mes).ini, lt: fim }, estadoDevolucao: { in: ["AVARIADO", "PERDIDO"] } }, select: { id: true } }),
      db.usuario.findMany({ where: { custoHoraCentavos: { not: null } }, select: { id: true, custoHoraCentavos: true } }),
    ]);
    // Taxa: regra única (OS do mês que voltaram na janela de garantia). Custo: quando o retorno aconteceu.
    const { comRetorno } = await retornosNaJanela(db, concluidas);
    const itens = await db.itemCatalogo.findMany({ where: { id: { in: [...new Set(ajustes.map((a) => a.itemId))] } }, select: { id: true, custoCentavos: true } });
    const custoRetorno = (o: (typeof retornos)[number]) => {
      const material = o.itens.reduce((s, i) => s + i.quantidade * i.custoUnitCentavos, 0);
      const ch = custosHora.find((u) => u.id === o.tecnicoId)?.custoHoraCentavos ?? 0;
      const mao = o.status === "CONCLUIDA" ? (minutosOS(o) / 60) * ch : 0;
      return Math.round(material + mao);
    };
    const retrab = contar(retornos, (o) => o.criadaEm, custoRetorno);
    const perdas = contar(ajustes, (a) => a.em, (a) => Math.round(-a.quantidade * (a.custoUnitCentavos ?? itens.find((i) => i.id === a.itemId)?.custoCentavos ?? 0)));
    const frota = contar(manut, (x) => x.em, (x) => x.valorCentavos);
    const qtdRetornos = contar(retornos, (o) => o.criadaEm);
    const feitas = contar(concluidas, (o) => o.concluidaEm);
    const voltaram = contar(concluidas.filter((o) => comRetorno.has(o.id)), (o) => o.concluidaEm);
    por("DESPERDICIO", cadaMes((m) => retrab[m]! + perdas[m]! + frota[m]!), cadaMes((m) => metaGeral(m, "DESPERDICIO")));
    por("RETRABALHO", cadaMes((m) => (feitas[m] ? voltaram[m]! / feitas[m]! : null)), cadaMes((m) => metaGeral(m, "RETRABALHO", true)));
    desperdicio = { retrabalhoCentavos: retrab[mes]!, retornos: qtdRetornos[mes]!, perdasEstoqueCentavos: perdas[mes]!, frotaEvitavelCentavos: frota[mes]!, ferramentasPerdidas: cautelas.length };
  })());

  await Promise.all(tarefas);
  const dias = diasUteisDoMes(mes, agora);
  const fracao = dias.total ? dias.decorridos / dias.total : 1;
  const itens: ItemPlacar[] = DEFS.filter((d) => tem(d.area) && real[d.chave]).map((d) => {
    const serie = meses.map((m) => ({ mes: m, meta: metas[d.chave][m] ?? null, realizado: real[d.chave][m] ?? null }));
    const ult = serie[serie.length - 1];
    return {
      chave: d.chave, rotulo: d.rotulo, detalhe: d.detalhe, area: d.area, unidade: d.unidade, sentido: d.sentido, acumula: d.acumula, serie,
      atual: lerIndicador({ meta: ult.meta, realizado: ult.realizado, sentido: d.sentido, acumula: d.acumula, fracaoMes: fracao }),
    };
  });
  return { mes, dias, areas, itens, desperdicio: desperdicio as Desperdicio | null };
}

/** Metas gerais do mês (diretoria). */
export async function metasGerais(ctx: Contexto, mes: string) {
  exigirDono(ctx);
  validar(mesValido, mes);
  const xs = await dbDaEmpresa(ctx.empresaId).metaEmpresa.findMany({ where: { mes }, select: { indicador: true, valor: true } });
  return Object.fromEntries(xs.map((x) => [x.indicador, x.valor])) as Partial<Record<IndicadorEmpresa, number>>;
}

const valorGeral = z.number().int().min(0).max(2_000_000_000);

/** Define metas gerais do mês. Valor ausente mantém; zero remove. Percentuais em pontos inteiros (0–100). */
export async function definirMetasGerais(ctx: Contexto, mes: string, valores: Partial<Record<IndicadorEmpresa, number>>) {
  exigirDono(ctx);
  validar(mesValido, mes);
  const campos: Record<string, string> = {};
  for (const g of METAS_GERAIS) {
    const v = valores[g.chave];
    if (v === undefined) continue;
    if (!valorGeral.safeParse(v).success || (g.unidade === "PCT" && v > 100)) campos[g.chave] = g.unidade === "PCT" ? "Use de 0 a 100." : "Valor inválido.";
  }
  if (Object.keys(campos).length) throw new ErroDominio("INVALIDO", Object.values(campos)[0], campos);
  await prisma.$transaction(async (tx) => {
    for (const g of METAS_GERAIS) {
      const v = valores[g.chave];
      if (v === undefined) continue;
      const chave = { empresaId: ctx.empresaId, mes, indicador: g.chave };
      if (v === 0) await tx.metaEmpresa.deleteMany({ where: chave });
      else await tx.metaEmpresa.upsert({ where: { empresaId_mes_indicador: chave }, create: { ...chave, valor: v }, update: { valor: v } });
    }
  });
}

/** Copia do mês anterior as metas gerais que ainda não existem no mês. */
export async function copiarMetasGerais(ctx: Contexto, mes: string) {
  exigirDono(ctx);
  validar(mesValido, mes);
  const [antes] = mesesAte(mes, 2);
  const db = dbDaEmpresa(ctx.empresaId);
  const [velhas, atuais] = await Promise.all([db.metaEmpresa.findMany({ where: { mes: antes } }), db.metaEmpresa.findMany({ where: { mes }, select: { indicador: true } })]);
  const novas = velhas.filter((v) => !atuais.some((a) => a.indicador === v.indicador));
  await prisma.metaEmpresa.createMany({ data: novas.map((v) => ({ empresaId: ctx.empresaId, mes, indicador: v.indicador, valor: v.valor })) });
  return novas.length;
}
