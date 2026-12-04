import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { IndicadorEmpresa } from "@/generated/prisma/client";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { diasUteisDoMes, lerIndicador, mesesAte, type Leitura, type Sentido } from "@/lib/metas-calculo";
import type { Perfil } from "@/lib/perfis";
import { exigirDono, type Contexto } from "./contexto";
import { limitesMes } from "./comissoes";
import { minutosOS, movimentos, type Movimento } from "./financeiro";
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

type Def = { chave: string; rotulo: string; detalhe: string; area: Area; unidade: Unidade; sentido: Sentido; acumula: boolean; soDetalhe?: boolean };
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
  { chave: "CHAMADOS", rotulo: "Chamados do plantão", detalhe: "Chamados abertos no período, com urgência e tempo até o despacho", area: "OPERACAO", unidade: "QTD", sentido: "MAIOR", acumula: true, soDetalhe: true },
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

/** Uma parcela do número: o registro que entrou na conta (com a tela de onde veio). */
export type LinhaFonte = {
  data: Date;
  descricao: string;
  cliente: string | null;
  /** valor em centavos (REAIS) ou 1 por registro (QTD e percentuais) */
  valor: number;
  /** subtotal a que pertence: origem da receita, "No prazo", "Voltou em garantia"… */
  grupo: string;
  referencia: string | null;
  href: string | null;
  /** quem responde pelo registro (vendedor, técnico, atendente, engenheiro): filtro "só o meu" */
  pessoas: string[];
  /** linha de serviço (valores do financeiro) */
  linhaId: string | null;
};

/** Numerador dos percentuais: grupo que conta a favor. Denominador: todas as linhas (margem: receita). */
const GRUPO_NUMERADOR: Record<string, string> = { CHEGADA: "No prazo", RETRABALHO: "Voltou em garantia" };
export const GRUPO_RECEITA = "Receita";

/** Mesmo cálculo para o placar e para o detalhe: o número é sempre a soma das linhas mostradas. */
export function agregar(chave: string, linhas: readonly LinhaFonte[]): number | null {
  const soma = (xs: readonly LinhaFonte[]) => xs.reduce((s, l) => s + l.valor, 0);
  if (chave === "MARGEM") {
    const rec = soma(linhas.filter((l) => l.grupo === GRUPO_RECEITA));
    return rec ? (rec - soma(linhas.filter((l) => l.grupo !== GRUPO_RECEITA))) / rec : null;
  }
  const num = GRUPO_NUMERADOR[chave];
  if (num) return linhas.length ? linhas.filter((l) => l.grupo === num).length / linhas.length : null;
  return soma(linhas);
}

export const ROTULO_ORIGEM_RECEITA: Partial<Record<Movimento["origem"], string>> = { OS: "Serviços concluídos", OBRA: "Obras entregues", CONTRATO: "Contratos (mensalidade)", LAUDO: "Laudos emitidos", MANUAL: "Lançamentos manuais" };
export const ROTULO_ORIGEM_CUSTO: Partial<Record<Movimento["origem"], string>> = { MATERIAL: "Material em OS", MAO_DE_OBRA: "Mão de obra em OS", FROTA: "Frota", MANUAL: "Despesas lançadas" };

/** Registros por indicador no período [ini, fim), das áreas pedidas. */
async function fontes(empresaId: string, areas: readonly Area[], ini: Date, fim: Date, ferramentasDe: Date) {
  const db = dbDaEmpresa(empresaId);
  const tem = (a: Area) => areas.includes(a);
  const out: Record<string, LinhaFonte[]> = {};
  const nomes = new Map<string, string>();
  const clientesPendentes = new Set<string>();
  const cli = (id: string | null | undefined) => { if (id) clientesPendentes.add(id); return id ?? null; };
  // cliente é resolvido no fim (um select só); até lá a linha guarda o id
  const comCliente: { linha: LinhaFonte; clienteId: string | null }[] = [];
  type Nova = Omit<LinhaFonte, "cliente" | "pessoas" | "linhaId"> & { pessoas?: (string | null)[]; linhaId?: string | null };
  const push = (chave: string, l: Nova, clienteId: string | null = null, cliente: string | null = null) => {
    const linha: LinhaFonte = { ...l, cliente, pessoas: (l.pessoas ?? []).filter((x): x is string => Boolean(x)), linhaId: l.linhaId ?? null };
    (out[chave] ??= []).push(linha);
    if (clienteId) comCliente.push({ linha, clienteId: cli(clienteId) });
  };
  let ferramentasPerdidas = 0;
  const tarefas: Promise<void>[] = [];

  if (tem("FINANCEIRO")) tarefas.push((async () => {
    const [mov, abast, veiculos] = await Promise.all([
      movimentos(empresaId, ini, fim),
      db.abastecimento.findMany({ where: { em: { gte: ini, lt: fim } }, select: { em: true, valorCentavos: true, veiculoId: true, litros: true } }),
      db.veiculo.findMany({ select: { id: true, placa: true } }),
    ]);
    const placa = (id: string) => veiculos.find((v) => v.id === id)?.placa ?? "?";
    for (const a of abast) push("COMBUSTIVEL", { data: a.em, descricao: `Abastecimento ${placa(a.veiculoId)} (${a.litros.toLocaleString("pt-BR")} L)`, valor: a.valorCentavos, grupo: placa(a.veiculoId), referencia: null, href: `/frota/${a.veiculoId}` });
    for (const m of mov) {
      const base = { data: m.data, descricao: m.descricao, valor: m.valorCentavos, referencia: m.referencia, href: m.href ?? (m.origem === "MANUAL" ? "/financeiro" : null), linhaId: m.linhaId };
      if (m.tipo === "RECEITA") {
        push("RECEITA", { ...base, grupo: ROTULO_ORIGEM_RECEITA[m.origem] ?? "Outras" }, null, m.cliente);
        push("MARGEM", { ...base, grupo: GRUPO_RECEITA }, null, m.cliente);
        if (m.origem === "CONTRATO") push("RECORRENTE", { ...base, grupo: "Contratos" }, null, m.cliente);
      } else {
        push("DESPESAS", { ...base, grupo: ROTULO_ORIGEM_CUSTO[m.origem] ?? "Outros" }, null, m.cliente);
        push("MARGEM", { ...base, grupo: ROTULO_ORIGEM_CUSTO[m.origem] ?? "Custos" }, null, m.cliente);
      }
    }
    for (const k of ["COMBUSTIVEL", "RECEITA", "MARGEM", "RECORRENTE", "DESPESAS"]) out[k] ??= [];
  })());

  if (tem("COMERCIAL")) tarefas.push((async () => {
    const [aprovados, enviados, visitas, vendedores] = await Promise.all([
      db.orcamento.findMany({
        where: { status: "APROVADO", aprovadoEm: { gte: ini, lt: fim } },
        select: { id: true, numero: true, titulo: true, clienteId: true, vendedorId: true, aprovadoEm: true, opcaoAprovadaId: true, opcoes: { select: { id: true, itens: { select: { quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } },
      }),
      db.orcamento.findMany({ where: { enviadoEm: { gte: ini, lt: fim } }, select: { id: true, numero: true, titulo: true, clienteId: true, vendedorId: true, enviadoEm: true, status: true } }),
      db.visita.findMany({ where: { status: "FEITA", checkoutEm: { gte: ini, lt: fim } }, select: { clienteId: true, vendedorId: true, checkoutEm: true, objetivo: true } }),
      db.usuario.findMany({ select: { id: true, nome: true } }),
    ]);
    const vend = (id: string) => vendedores.find((u) => u.id === id)?.nome ?? "Vendedor";
    for (const o of aprovados) {
      const total = totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos;
      const base = { data: o.aprovadoEm!, descricao: o.titulo, grupo: vend(o.vendedorId), referencia: `Orçamento ${o.numero}`, href: `/comercial/orcamentos/${o.id}`, pessoas: [o.vendedorId] };
      push("VENDAS", { ...base, valor: total }, o.clienteId);
      push("CONTRATOS", { ...base, valor: 1 }, o.clienteId);
    }
    for (const o of enviados) push("PROPOSTAS", { data: o.enviadoEm!, descricao: o.titulo, valor: 1, grupo: vend(o.vendedorId), referencia: `Orçamento ${o.numero}`, href: `/comercial/orcamentos/${o.id}`, pessoas: [o.vendedorId] }, o.clienteId);
    for (const v of visitas) push("VISITAS", { data: v.checkoutEm!, descricao: v.objetivo, valor: 1, grupo: vend(v.vendedorId), referencia: null, href: `/clientes/${v.clienteId}`, pessoas: [v.vendedorId] }, v.clienteId);
    for (const k of ["VENDAS", "CONTRATOS", "PROPOSTAS", "VISITAS"]) out[k] ??= [];
  })());

  if (tem("OPERACAO")) tarefas.push((async () => {
    const [concluidas, laudos, chamados, abertos, pessoas] = await Promise.all([
      db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: ini, lt: fim }, tipo: { not: "RETORNO_GARANTIA" } }, select: { id: true, numero: true, titulo: true, clienteId: true, tecnicoId: true, concluidaEm: true } }),
      db.laudo.findMany({ where: { status: "EMITIDO", emitidoEm: { gte: ini, lt: fim } }, select: { id: true, numero: true, titulo: true, clienteId: true, responsavelId: true, emitidoEm: true } }),
      // Chegaram no período, ou venceram o prazo no período sem ninguém chegar (contam como fora do prazo).
      db.chamado.findMany({ where: { OR: [{ chegadaEm: { gte: ini, lt: fim } }, { chegadaEm: null, status: { not: "CANCELADO" }, prazoChegada: { gte: ini, lt: fim } }] }, select: { id: true, numero: true, clienteId: true, nomeContato: true, sintoma: true, chegadaEm: true, prazoChegada: true, tecnicoId: true, atendenteId: true } }),
      db.chamado.findMany({ where: { abertoEm: { gte: ini, lt: fim } }, select: { id: true, numero: true, clienteId: true, nomeContato: true, sintoma: true, urgencia: true, status: true, abertoEm: true, despachadoEm: true, tecnicoId: true, atendenteId: true } }),
      db.usuario.findMany({ select: { id: true, nome: true } }),
    ]);
    const nome = (id: string | null) => (id ? pessoas.find((u) => u.id === id)?.nome ?? "—" : "Sem responsável");
    for (const o of concluidas) push("OS_CONCLUIDAS", { data: o.concluidaEm!, descricao: o.titulo, valor: 1, grupo: nome(o.tecnicoId), referencia: `OS ${o.numero}`, href: `/ordens-de-servico/${o.id}`, pessoas: [o.tecnicoId] }, o.clienteId);
    for (const l of laudos) push("LAUDOS", { data: l.emitidoEm!, descricao: l.titulo, valor: 1, grupo: nome(l.responsavelId), referencia: `Laudo ${l.numero}`, href: `/laudos/${l.id}`, pessoas: [l.responsavelId] }, l.clienteId);
    for (const c of chamados) {
      const noPrazo = Boolean(c.chegadaEm && c.chegadaEm <= c.prazoChegada);
      push("CHEGADA", { data: c.chegadaEm ?? c.prazoChegada, descricao: `${c.sintoma}${c.chegadaEm ? "" : " (ninguém chegou no prazo)"}`, valor: 1, grupo: noPrazo ? "No prazo" : "Fora do prazo", referencia: `Chamado ${c.numero}`, href: `/atendimento/${c.id}`, pessoas: [c.tecnicoId, c.atendenteId] }, c.clienteId, c.clienteId ? null : c.nomeContato);
    }
    for (const c of abertos) {
      const despacho = c.despachadoEm ? Math.round((c.despachadoEm.getTime() - c.abertoEm.getTime()) / 60_000) : null;
      const situacao = c.status === "CANCELADO" ? " · cancelado" : despacho == null ? " · sem despacho" : ` · despacho em ${despacho} min`;
      push("CHAMADOS", { data: c.abertoEm, descricao: `${c.sintoma}${situacao}`, valor: 1, grupo: ROTULO_URGENCIA[c.urgencia] ?? c.urgencia, referencia: `Chamado ${c.numero}`, href: `/atendimento/${c.id}`, pessoas: [c.atendenteId, c.tecnicoId] }, c.clienteId, c.clienteId ? null : c.nomeContato);
    }
    for (const k of ["OS_CONCLUIDAS", "LAUDOS", "CHEGADA", "CHAMADOS"]) out[k] ??= [];
  })());

  if (tem("DESPERDICIO")) tarefas.push((async () => {
    const [retornos, concluidas, ajustes, manut, cautelas, custosHora, veiculos] = await Promise.all([
      db.ordemServico.findMany({ where: { tipo: "RETORNO_GARANTIA", status: { not: "CANCELADA" }, criadaEm: { gte: ini, lt: fim } }, select: { id: true, numero: true, titulo: true, clienteId: true, criadaEm: true, status: true, concluidaEm: true, iniciadaEm: true, duracaoMin: true, tecnicoId: true, itens: { select: { quantidade: true, custoUnitCentavos: true } } } }),
      db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: ini, lt: fim }, tipo: { not: "RETORNO_GARANTIA" } }, select: { id: true, numero: true, titulo: true, clienteId: true, concluidaEm: true, tecnicoId: true } }),
      db.movimentoEstoque.findMany({ where: { tipo: "AJUSTE", quantidade: { lt: 0 }, em: { gte: ini, lt: fim } }, select: { em: true, quantidade: true, custoUnitCentavos: true, itemId: true, motivo: true } }),
      db.manutencaoVeiculo.findMany({ where: { tipo: { in: ["CORRETIVA", "AVARIA", "MULTA"] }, em: { gte: ini, lt: fim } }, select: { em: true, valorCentavos: true, veiculoId: true, tipo: true, descricao: true } }),
      db.cautelaFerramenta.count({ where: { devolvidaEm: { gte: ferramentasDe, lt: fim }, estadoDevolucao: { in: ["AVARIADO", "PERDIDO"] } } }),
      db.usuario.findMany({ where: { custoHoraCentavos: { not: null } }, select: { id: true, custoHoraCentavos: true } }),
      db.veiculo.findMany({ select: { id: true, placa: true } }),
    ]);
    ferramentasPerdidas = cautelas;
    // Taxa: regra única (OS do mês que voltaram na janela de garantia). Custo: quando o retorno aconteceu.
    const { comRetorno } = await retornosNaJanela(db, concluidas);
    const itens = await db.itemCatalogo.findMany({ where: { id: { in: [...new Set(ajustes.map((a) => a.itemId))] } }, select: { id: true, nome: true, custoCentavos: true } });
    for (const o of retornos) {
      const material = o.itens.reduce((s, i) => s + i.quantidade * i.custoUnitCentavos, 0);
      const ch = custosHora.find((u) => u.id === o.tecnicoId)?.custoHoraCentavos ?? 0;
      const mao = o.status === "CONCLUIDA" ? (minutosOS(o) / 60) * ch : 0;
      push("DESPERDICIO", { data: o.criadaEm, descricao: o.titulo, valor: Math.round(material + mao), grupo: GRUPO_DESPERDICIO.RETRABALHO, referencia: `OS ${o.numero}`, href: `/ordens-de-servico/${o.id}`, pessoas: [o.tecnicoId] }, o.clienteId);
    }
    for (const a of ajustes) {
      const item = itens.find((i) => i.id === a.itemId);
      push("DESPERDICIO", { data: a.em, descricao: `${item?.nome ?? "Item"}: ${-a.quantidade} un.${a.motivo ? ` (${a.motivo})` : ""}`, valor: Math.round(-a.quantidade * (a.custoUnitCentavos ?? item?.custoCentavos ?? 0)), grupo: GRUPO_DESPERDICIO.PERDAS, referencia: null, href: `/estoque/${a.itemId}` });
    }
    const placa = (id: string) => veiculos.find((v) => v.id === id)?.placa ?? "?";
    for (const m of manut) push("DESPERDICIO", { data: m.em, descricao: `${placa(m.veiculoId)}: ${m.descricao}`, valor: m.valorCentavos, grupo: GRUPO_DESPERDICIO.FROTA, referencia: null, href: `/frota/${m.veiculoId}` });
    for (const o of concluidas) push("RETRABALHO", { data: o.concluidaEm!, descricao: o.titulo, valor: 1, grupo: comRetorno.has(o.id) ? "Voltou em garantia" : "Sem retorno", referencia: `OS ${o.numero}`, href: `/ordens-de-servico/${o.id}`, pessoas: [o.tecnicoId] }, o.clienteId);
    for (const k of ["DESPERDICIO", "RETRABALHO"]) out[k] ??= [];
  })());

  await Promise.all(tarefas);
  if (clientesPendentes.size) {
    for (const c of await db.cliente.findMany({ where: { id: { in: [...clientesPendentes] } }, select: { id: true, nome: true } })) nomes.set(c.id, c.nome);
    for (const x of comCliente) if (x.clienteId) x.linha.cliente = nomes.get(x.clienteId) ?? null;
  }
  return { linhas: out, ferramentasPerdidas };
}

const ROTULO_URGENCIA: Record<string, string> = { EMERGENCIA: "Emergência", URGENTE: "Urgente", AGENDAR: "Agendar", CEMIG: "Concessionária" };

export const GRUPO_DESPERDICIO = { RETRABALHO: "Retrabalho (garantia)", PERDAS: "Perdas de estoque", FROTA: "Frota evitável" } as const;

const mesDe = (meses: readonly string[], d: Date) => meses.find((m) => { const l = limitesMes(m); return d >= l.ini && d < l.fim; }) ?? null;
/** Realizado é o que já aconteceu: o mês corrente vai até agora. */
const fimAteAgora = (ini: Date, mes: string, agora: Date) => new Date(Math.max(ini.getTime() + 1, Math.min(limitesMes(mes).fim.getTime(), agora.getTime())));

/** Placar das áreas pedidas (só as que o perfil pode ver), nos 3 meses até `mes`. */
export async function placar(ctx: Contexto, mes: string, pedidas: readonly Area[] = AREAS, agora = new Date()) {
  validar(mesValido, mes);
  const areas = areasPermitidas(ctx.perfis).filter((a) => pedidas.includes(a));
  if (!areas.length) throw proibido();
  const meses = mesesAte(mes, 3);
  const ini = limitesMes(meses[0]).ini;
  const fim = fimAteAgora(ini, mes, agora);
  const db = dbDaEmpresa(ctx.empresaId);

  const [{ linhas, ferramentasPerdidas }, metas] = await Promise.all([fontes(ctx.empresaId, areas, ini, fim, limitesMes(mes).ini), metasDoIndicador(db, meses)]);
  const porMes = (xs: readonly LinhaFonte[], m: string) => xs.filter((l) => mesDe(meses, l.data) === m);

  const dias = diasUteisDoMes(mes, agora);
  const fracao = dias.total ? dias.decorridos / dias.total : 1;
  const itens: ItemPlacar[] = DEFS.filter((d) => !d.soDetalhe && areas.includes(d.area) && linhas[d.chave]).map((d) => {
    const serie = meses.map((m) => ({ mes: m, meta: metas(d.chave, m), realizado: agregar(d.chave, porMes(linhas[d.chave], m)) }));
    const ult = serie[serie.length - 1];
    return {
      chave: d.chave, rotulo: d.rotulo, detalhe: d.detalhe, area: d.area, unidade: d.unidade, sentido: d.sentido, acumula: d.acumula, serie,
      atual: lerIndicador({ meta: ult.meta, realizado: ult.realizado, sentido: d.sentido, acumula: d.acumula, fracaoMes: fracao }),
    };
  });
  let desperdicio: Desperdicio | null = null;
  if (linhas.DESPERDICIO) {
    const doMes = porMes(linhas.DESPERDICIO, mes);
    const g = (k: string) => doMes.filter((l) => l.grupo === k);
    desperdicio = {
      retrabalhoCentavos: agregar("DESPERDICIO", g(GRUPO_DESPERDICIO.RETRABALHO))!, retornos: g(GRUPO_DESPERDICIO.RETRABALHO).length,
      perdasEstoqueCentavos: agregar("DESPERDICIO", g(GRUPO_DESPERDICIO.PERDAS))!, frotaEvitavelCentavos: agregar("DESPERDICIO", g(GRUPO_DESPERDICIO.FROTA))!, ferramentasPerdidas,
    };
  }
  return { mes, dias, areas, itens, desperdicio };
}

/** Meta de cada indicador no mês: gerais da diretoria ou soma das metas individuais. */
export async function metasDoIndicador(db: ReturnType<typeof dbDaEmpresa>, meses: readonly string[]) {
  const [gerais, metasR$, metasQtd, empresa] = await Promise.all([
    db.metaEmpresa.findMany({ where: { mes: { in: [...meses] } }, select: { mes: true, indicador: true, valor: true } }),
    db.meta.findMany({ where: { mes: { in: [...meses] } }, select: { mes: true, valorCentavos: true } }),
    db.metaIndicador.findMany({ where: { mes: { in: [...meses] } }, select: { mes: true, indicador: true, valor: true } }),
    db.empresa.findFirst({ select: { metaChegadaNoPrazoPct: true } }),
  ]);
  const PCT = new Set(["MARGEM", "RETRABALHO"]);
  return (chave: string, m: string): number | null => {
    if (chave === "CHEGADA") return (empresa?.metaChegadaNoPrazoPct ?? 90) / 100;
    if (chave === "VENDAS") return metasR$.filter((x) => x.mes === m).reduce((s, x) => s + x.valorCentavos, 0) || null;
    const geral = gerais.find((g) => g.mes === m && g.indicador === chave);
    if (geral) return PCT.has(chave) ? geral.valor / 100 : geral.valor;
    if (["CONTRATOS", "PROPOSTAS", "VISITAS", "OS_CONCLUIDAS", "LAUDOS"].includes(chave)) return metasQtd.filter((x) => x.mes === m && x.indicador === chave).reduce((s, x) => s + x.valor, 0) || null;
    return null;
  };
}

/** Meta individual do mês (vendedor: vendas em R$; demais: metas de quantidade por pessoa). */
async function metaIndividual(db: ReturnType<typeof dbDaEmpresa>, chave: string, mes: string, usuarioId: string) {
  if (chave === "VENDAS") return (await db.meta.findFirst({ where: { mes, vendedorId: usuarioId }, select: { valorCentavos: true } }))?.valorCentavos ?? null;
  if (!["CONTRATOS", "PROPOSTAS", "VISITAS", "OS_CONCLUIDAS", "LAUDOS"].includes(chave)) return null;
  return (await db.metaIndicador.findFirst({ where: { mes, usuarioId, indicador: chave as "CONTRATOS" }, select: { valor: true } }))?.valor ?? null;
}

/** Técnico e vendedor veem o detalhe só dos próprios registros. */
const PROPRIOS: Partial<Record<Perfil, string[]>> = {
  TECNICO: ["OS_CONCLUIDAS", "RETRABALHO", "CHEGADA"],
  VENDEDOR_INTERNO: ["VENDAS", "CONTRATOS", "PROPOSTAS", "VISITAS"],
  VENDEDOR_EXTERNO: ["VENDAS", "CONTRATOS", "PROPOSTAS", "VISITAS"],
};
/** Fora da área, o plantão é do atendente também (tela de desempenho do atendimento). */
const EXTRAS: Partial<Record<Perfil, string[]>> = { ATENDENTE: ["CHAMADOS", "CHEGADA"] };

/** "tudo", "proprio" (só registros da pessoa) ou null (sem acesso). */
export function acessoDetalhe(perfis: readonly Perfil[], chave: string): "tudo" | "proprio" | null {
  const def = DEFS.find((d) => d.chave === chave);
  if (!def) return null;
  if (areasPermitidas(perfis).includes(def.area) || perfis.some((p) => EXTRAS[p]?.includes(chave))) return "tudo";
  return perfis.some((p) => PROPRIOS[p]?.includes(chave)) ? "proprio" : null;
}

export type FiltroDetalhe = { pessoa?: string; grupo?: string; cliente?: string; linha?: string };
export type Periodo = { mes: string } | { de: Date; ate: Date; rotulo: string };
const textoFiltro = z.string().max(120).optional();
const filtroValido = z.object({ pessoa: textoFiltro, grupo: textoFiltro, cliente: textoFiltro, linha: textoFiltro });

/**
 * De onde vem o número: os registros de um indicador no mês (ou num período), com subtotais por origem e por cliente.
 * Filtros opcionais por pessoa, origem, cliente ou linha; técnico e vendedor sempre veem só o que é deles.
 */
export async function detalheIndicador(ctx: Contexto, chave: string, quando: Periodo | string, agora = new Date(), filtro: FiltroDetalhe = {}) {
  const periodo: Periodo = typeof quando === "string" ? { mes: quando } : quando;
  const def = DEFS.find((d) => d.chave === chave);
  if (!def) throw new ErroDominio("NAO_ENCONTRADO", "Indicador não encontrado.");
  if ("mes" in periodo) validar(mesValido, periodo.mes);
  const acesso = acessoDetalhe(ctx.perfis, chave);
  if (!acesso) throw proibido();
  const f = validar(filtroValido, filtro);
  if (acesso === "proprio") f.pessoa = ctx.usuarioId;
  const ini = "mes" in periodo ? limitesMes(periodo.mes).ini : periodo.de;
  const ateFim = "mes" in periodo ? limitesMes(periodo.mes).fim : periodo.ate;
  if (!(ateFim > ini) || ateFim.getTime() - ini.getTime() > 400 * 86_400_000) throw new ErroDominio("INVALIDO", "Período inválido.");
  const fim = new Date(Math.max(ini.getTime() + 1, Math.min(ateFim.getTime(), agora.getTime())));
  const db = dbDaEmpresa(ctx.empresaId);
  const [{ linhas }, metas, pessoa, linha] = await Promise.all([
    fontes(ctx.empresaId, [def.area], ini, fim, ini),
    "mes" in periodo ? metasDoIndicador(db, [periodo.mes]) : null,
    f.pessoa ? db.usuario.findFirst({ where: { id: f.pessoa }, select: { nome: true } }) : null,
    f.linha ? db.linhaServico.findFirst({ where: { id: f.linha }, select: { nome: true } }) : null,
  ]);
  const xs = (linhas[chave] ?? [])
    .filter((l) => (!f.pessoa || l.pessoas.includes(f.pessoa)) && (!f.grupo || l.grupo === f.grupo) && (!f.cliente || (l.cliente ?? "Sem cliente") === f.cliente) && (!f.linha || l.linhaId === f.linha))
    .sort((a, b) => b.data.getTime() - a.data.getTime());
  const subtotal = (chaveDe: (l: LinhaFonte) => string) => {
    const m = new Map<string, { nome: string; registros: number; valor: number }>();
    for (const l of xs) {
      const k = chaveDe(l);
      const g = m.get(k) ?? { nome: k, registros: 0, valor: 0 };
      g.registros++;
      g.valor += l.valor;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.valor - a.valor || b.registros - a.registros);
  };
  const filtros = [
    f.pessoa && acesso === "tudo" ? { campo: "pessoa", rotulo: pessoa?.nome ?? "Pessoa" } : null,
    f.grupo ? { campo: "grupo", rotulo: f.grupo } : null,
    f.cliente ? { campo: "cliente", rotulo: f.cliente } : null,
    f.linha ? { campo: "linha", rotulo: linha?.nome ?? "Linha" } : null,
  ].filter((x): x is { campo: string; rotulo: string } => Boolean(x));
  // Meta: da empresa sem filtro; filtrado só por pessoa, a meta individual dela (vendas e metas de quantidade).
  const mesMeta = "mes" in periodo ? periodo.mes : null;
  const soPessoa = Boolean(f.pessoa) && !f.grupo && !f.cliente && !f.linha;
  const meta = !mesMeta ? null
    : !filtros.length && acesso === "tudo" ? metas!(chave, mesMeta)
      : soPessoa ? await metaIndividual(db, chave, mesMeta, f.pessoa!) : null;
  return {
    ...def, periodo: "mes" in periodo ? { mes: periodo.mes } : { rotulo: periodo.rotulo }, meta, realizado: agregar(chave, xs), linhas: xs,
    grupos: subtotal((l) => l.grupo),
    clientes: subtotal((l) => l.cliente ?? "Sem cliente"),
    detalhe: acesso === "proprio" || soPessoa ? "Registros da pessoa no período" : def.detalhe,
    emAndamento: fim < ateFim, proprio: acesso === "proprio", filtros,
  };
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
