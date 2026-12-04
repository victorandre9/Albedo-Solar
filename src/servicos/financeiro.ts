import { z } from "zod";
import { dbDaEmpresa } from "@/lib/db";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { receitaContratos } from "./contratos";

/** Financeiro gerencial: valores para decisão. Não emite nota, não calcula tributo, não substitui o sistema fiscal. */
const GEREM = ["FINANCEIRO"] as const;
const DIA = 86_400_000;
export const PERIODO_MAXIMO_DIAS = 400;

export const CATEGORIAS = {
  RECEITA: ["Serviço avulso", "Venda de produto", "Outra receita"],
  DESPESA: ["Aluguel e escritório", "Folha administrativa (fora de OS)", "Material sem OS", "Veículos (seguro e documentação)", "Ferramentas", "Marketing", "Administrativo", "Outra despesa"],
} as const;

const novo = z.object({
  tipo: z.enum(["RECEITA", "DESPESA"]),
  categoria: z.string().trim().min(2).max(60),
  descricao: z.string().trim().min(2, "Descreva.").max(200),
  valorCentavos: z.number().int().min(1, "Informe o valor.").max(2_000_000_000),
  competencia: z.date(),
  vencimento: z.date().optional(),
  pagoEm: z.date().optional(),
  linhaId: z.string().min(1).optional(),
  clienteId: z.string().min(1).optional(),
  referencia: z.string().trim().max(80).optional(),
});

export async function lancar(ctx: Contexto, e: z.input<typeof novo>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(novo, e);
  if (!(CATEGORIAS[d.tipo] as readonly string[]).includes(d.categoria)) throw new ErroDominio("INVALIDO", "Categoria inválida.", { categoria: "Categoria inválida." });
  const db = dbDaEmpresa(ctx.empresaId);
  if (d.linhaId && !(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  if (d.clienteId && !(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  return db.lancamento.create({ data: { ...d, empresaId: ctx.empresaId, criadoPorId: ctx.usuarioId } });
}

export async function marcarPago(ctx: Contexto, id: string, em = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const r = await dbDaEmpresa(ctx.empresaId).lancamento.updateMany({ where: { id, pagoEm: null, canceladoEm: null }, data: { pagoEm: em } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Lançamento já pago ou cancelado.");
}

export async function cancelarLancamento(ctx: Contexto, id: string, em = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const r = await dbDaEmpresa(ctx.empresaId).lancamento.updateMany({ where: { id, canceladoEm: null }, data: { canceladoEm: em } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Lançamento já cancelado.");
}

export async function listarLancamentos(ctx: Contexto, de: Date, ate: Date) {
  exigirPerfil(ctx, ...GEREM);
  conferirPeriodo(de, ate);
  return dbDaEmpresa(ctx.empresaId).lancamento.findMany({ where: { competencia: { gte: de, lt: ate }, canceladoEm: null }, orderBy: { competencia: "desc" }, take: 500 });
}

export async function contasEmAberto(ctx: Contexto, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const lista = await dbDaEmpresa(ctx.empresaId).lancamento.findMany({ where: { pagoEm: null, canceladoEm: null, vencimento: { not: null } }, orderBy: { vencimento: "asc" }, take: 200 });
  return lista.map((l) => ({ ...l, atrasado: l.vencimento! < agora }));
}

/** Faixas de atraso do contas a receber (padrão de mercado: 30/60/90). */
export const FAIXAS_ATRASO = [
  { chave: "1-30", rotulo: "1 a 30 dias", ate: 30 },
  { chave: "31-60", rotulo: "31 a 60 dias", ate: 60 },
  { chave: "61-90", rotulo: "61 a 90 dias", ate: 90 },
  { chave: "90+", rotulo: "Mais de 90 dias", ate: Infinity },
] as const;
export type FaixaAtraso = (typeof FAIXAS_ATRASO)[number]["chave"];

/** Inadimplência: contas a receber vencidas e não pagas, por faixa de atraso e por cliente. */
export async function inadimplencia(ctx: Contexto, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.lancamento.findMany({
    where: { tipo: "RECEITA", pagoEm: null, canceladoEm: null, vencimento: { lt: agora } },
    orderBy: { vencimento: "asc" },
    take: 2000,
  });
  const clientes = await db.cliente.findMany({ where: { id: { in: [...new Set(lista.flatMap((l) => (l.clienteId ? [l.clienteId] : [])))] } }, select: { id: true, nome: true } });
  const itens = lista.map((l) => {
    const diasAtraso = Math.max(1, Math.floor((agora.getTime() - l.vencimento!.getTime()) / 86_400_000));
    return {
      id: l.id, descricao: l.descricao, referencia: l.referencia, categoria: l.categoria, valorCentavos: l.valorCentavos, vencimento: l.vencimento!,
      clienteId: l.clienteId, cliente: clientes.find((c) => c.id === l.clienteId)?.nome ?? "Sem cliente",
      diasAtraso, faixa: FAIXAS_ATRASO.find((f) => diasAtraso <= f.ate)!.chave as FaixaAtraso,
    };
  });
  const faixas = FAIXAS_ATRASO.map((f) => {
    const xs = itens.filter((i) => i.faixa === f.chave);
    return { chave: f.chave as FaixaAtraso, rotulo: f.rotulo, quantidade: xs.length, valorCentavos: xs.reduce((s, i) => s + i.valorCentavos, 0) };
  });
  const mapa = new Map<string, { clienteId: string | null; nome: string; quantidade: number; valorCentavos: number; maiorAtrasoDias: number }>();
  for (const i of itens) {
    const c = mapa.get(i.cliente) ?? { clienteId: i.clienteId, nome: i.cliente, quantidade: 0, valorCentavos: 0, maiorAtrasoDias: 0 };
    c.quantidade++; c.valorCentavos += i.valorCentavos; c.maiorAtrasoDias = Math.max(c.maiorAtrasoDias, i.diasAtraso);
    mapa.set(i.cliente, c);
  }
  return {
    totalCentavos: itens.reduce((s, i) => s + i.valorCentavos, 0),
    faixas,
    porCliente: [...mapa.values()].sort((a, b) => b.valorCentavos - a.valorCentavos),
    itens: itens.sort((a, b) => b.diasAtraso - a.diasAtraso),
  };
}

export function conferirPeriodo(de: Date, ate: Date) {
  if (Number.isNaN(de.getTime()) || Number.isNaN(ate.getTime()) || ate <= de) throw new ErroDominio("INVALIDO", "Período inválido.");
  if (ate.getTime() - de.getTime() > PERIODO_MAXIMO_DIAS * DIA) throw new ErroDominio("INVALIDO", `Período de no máximo ${PERIODO_MAXIMO_DIAS} dias.`);
}

export type Origem = "OS" | "OBRA" | "CONTRATO" | "LAUDO" | "MANUAL" | "MATERIAL" | "MAO_DE_OBRA" | "FROTA";
export const ROTULO_ORIGEM: Record<Origem, string> = {
  OS: "Ordem de serviço", OBRA: "Obra concluída", CONTRATO: "Contrato (mês)", LAUDO: "Laudo emitido", MANUAL: "Lançamento manual",
  MATERIAL: "Material em OS", MAO_DE_OBRA: "Mão de obra em OS", FROTA: "Frota (combustível e manutenção)",
};

export type Movimento = {
  data: Date;
  tipo: "RECEITA" | "CUSTO";
  origem: Origem;
  descricao: string;
  linhaId: string | null;
  cliente: string | null;
  valorCentavos: number;
  referencia: string | null;
  /** Obra a que o custo pertence (margem por obra). */
  projetoId?: string | null;
  /** Tela de origem do valor (OS, obra, contrato, laudo, veículo). */
  href?: string | null;
};

/** Tempo de OS para custo e produtividade: o real, limitado a 3× o previsto (OS esquecida aberta não vira dias de custo). */
export function minutosOS(o: { iniciadaEm: Date | null; concluidaEm: Date | null; duracaoMin: number }) {
  if (!o.iniciadaEm || !o.concluidaEm) return o.duracaoMin;
  return Math.min(Math.max(0, (o.concluidaEm.getTime() - o.iniciadaEm.getTime()) / 60_000), 3 * o.duracaoMin);
}

const soma = (itens: { quantidade: number; precoUnitCentavos?: number; custoUnitCentavos?: number }[], campo: "precoUnitCentavos" | "custoUnitCentavos") =>
  Math.round(itens.reduce((s, i) => s + i.quantidade * (i[campo] ?? 0), 0));

/**
 * Resultado gerencial do período, montado do que já existe no sistema:
 * receita de OS avulsas concluídas, obras concluídas, meses de contrato, laudos emitidos e lançamentos manuais;
 * custo de material e mão de obra das OS, frota e despesas manuais.
 */
export async function movimentos(empresaId: string, de: Date, ate: Date): Promise<Movimento[]> {
  conferirPeriodo(de, ate);
  const db = dbDaEmpresa(empresaId);
  const [ordens, obras, meses, laudos, manuais, abast, manut, linhaLaudo, veiculos] = await Promise.all([
    db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: de, lt: ate } }, include: { itens: true } }),
    db.projeto.findMany({ where: { status: "CONCLUIDO", concluidoEm: { gte: de, lt: ate } } }),
    receitaContratos(empresaId, de, ate),
    db.laudo.findMany({ where: { status: "EMITIDO", emitidoEm: { gte: de, lt: ate }, osId: null } }),
    db.lancamento.findMany({ where: { competencia: { gte: de, lt: ate }, canceladoEm: null } }),
    db.abastecimento.findMany({ where: { em: { gte: de, lt: ate } } }),
    db.manutencaoVeiculo.findMany({ where: { em: { gte: de, lt: ate } } }),
    db.linhaServico.findFirst({ where: { tipo: "LAUDO_TECNICO" }, select: { id: true } }),
    db.veiculo.findMany({ select: { id: true, placa: true } }),
  ]);
  const ids = [...new Set([...ordens.map((o) => o.clienteId), ...obras.map((o) => o.clienteId), ...meses.map((m) => m.contrato.clienteId), ...laudos.map((l) => l.clienteId), ...manuais.map((l) => l.clienteId).filter((x): x is string => Boolean(x))])];
  const tecnicos = [...new Set(ordens.map((o) => o.tecnicoId).filter((x): x is string => Boolean(x)))];
  const [clientes, custos, projetosDasOs] = await Promise.all([
    db.cliente.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } }),
    db.usuario.findMany({ where: { id: { in: tecnicos } }, select: { id: true, custoHoraCentavos: true } }),
    db.projeto.findMany({ where: { id: { in: ordens.map((o) => o.projetoId).filter((x): x is string => Boolean(x)) } }, select: { id: true, linhaId: true } }),
  ]);
  const nome = (id: string | null) => (id ? clientes.find((c) => c.id === id)?.nome ?? null : null);
  const out: Movimento[] = [];

  for (const o of ordens) {
    const linhaId = o.linhaId ?? projetosDasOs.find((p) => p.id === o.projetoId)?.linhaId ?? null;
    const ref = `OS ${o.numero}`;
    // OS de obra e de contrato não somam receita própria: a receita vem da obra e do contrato.
    if (!o.projetoId && !o.contratoId && o.tipo !== "RETORNO_GARANTIA") {
      const v = soma(o.itens, "precoUnitCentavos");
      if (v > 0) out.push({ data: o.concluidaEm!, tipo: "RECEITA", origem: "OS", descricao: o.titulo, linhaId, cliente: nome(o.clienteId), valorCentavos: v, referencia: ref, href: `/ordens-de-servico/${o.id}` });
    }
    const material = soma(o.itens, "custoUnitCentavos");
    if (material > 0) out.push({ data: o.concluidaEm!, tipo: "CUSTO", origem: "MATERIAL", descricao: o.titulo, linhaId, cliente: nome(o.clienteId), valorCentavos: material, referencia: ref, projetoId: o.projetoId, href: `/ordens-de-servico/${o.id}` });
    const custoHora = custos.find((u) => u.id === o.tecnicoId)?.custoHoraCentavos;
    if (custoHora) {
      const v = Math.round((minutosOS(o) / 60) * custoHora);
      if (v > 0) out.push({ data: o.concluidaEm!, tipo: "CUSTO", origem: "MAO_DE_OBRA", descricao: o.titulo, linhaId, cliente: nome(o.clienteId), valorCentavos: v, referencia: ref, projetoId: o.projetoId, href: `/ordens-de-servico/${o.id}` });
    }
  }
  for (const p of obras) out.push({ data: p.concluidoEm!, tipo: "RECEITA", origem: "OBRA", descricao: p.titulo, linhaId: p.linhaId, cliente: nome(p.clienteId), valorCentavos: p.valorCentavos, referencia: `Obra ${p.numero}`, projetoId: p.id, href: `/projetos/${p.id}` });
  for (const m of meses) {
    if (m.contrato.valorMensalCentavos > 0) out.push({ data: m.mes, tipo: "RECEITA", origem: "CONTRATO", descricao: m.contrato.titulo, linhaId: m.contrato.linhaId, cliente: nome(m.contrato.clienteId), valorCentavos: m.contrato.valorMensalCentavos, referencia: `Contrato ${m.contrato.numero}`, href: `/contratos/${m.contrato.id}` });
  }
  for (const l of laudos) {
    if (l.valorCentavos > 0) out.push({ data: l.emitidoEm!, tipo: "RECEITA", origem: "LAUDO", descricao: l.titulo, linhaId: linhaLaudo?.id ?? null, cliente: nome(l.clienteId), valorCentavos: l.valorCentavos, referencia: `Laudo ${l.numero}`, href: `/laudos/${l.id}` });
  }
  for (const l of manuais) {
    out.push({ data: l.competencia, tipo: l.tipo === "RECEITA" ? "RECEITA" : "CUSTO", origem: "MANUAL", descricao: `${l.categoria}: ${l.descricao}`, linhaId: l.linhaId, cliente: nome(l.clienteId), valorCentavos: l.valorCentavos, referencia: l.referencia });
  }
  const placa = (id: string) => veiculos.find((v) => v.id === id)?.placa ?? "?";
  for (const a of abast) out.push({ data: a.em, tipo: "CUSTO", origem: "FROTA", descricao: `Combustível ${placa(a.veiculoId)}`, linhaId: null, cliente: null, valorCentavos: a.valorCentavos, referencia: null, href: `/frota/${a.veiculoId}` });
  for (const m of manut) out.push({ data: m.em, tipo: "CUSTO", origem: "FROTA", descricao: `Manutenção ${placa(m.veiculoId)}: ${m.descricao}`, linhaId: null, cliente: null, valorCentavos: m.valorCentavos, referencia: null, href: `/frota/${m.veiculoId}` });
  return out.sort((a, b) => a.data.getTime() - b.data.getTime());
}

/**
 * Resultado por linha. Custos sem linha (frota, despesas gerais) são rateados pela receita de cada linha,
 * para a margem não ficar bonita só porque o custo ficou "sem dono".
 */
export async function resultadoPorLinha(empresaId: string, de: Date, ate: Date, mov?: Movimento[]) {
  const [lista, linhas] = await Promise.all([mov ?? movimentos(empresaId, de, ate), linhasOrdenadas(empresaId)]);
  return calcularPorLinha(lista, linhas);
}

function linhasOrdenadas(empresaId: string) {
  return dbDaEmpresa(empresaId).linhaServico.findMany({ orderBy: { ordem: "asc" }, select: { id: true, nome: true } });
}

function calcularPorLinha(lista: Movimento[], linhas: { id: string; nome: string }[]) {
  const receitaTotal = lista.filter((m) => m.tipo === "RECEITA").reduce((s, m) => s + m.valorCentavos, 0);
  const custoGeral = lista.filter((m) => m.tipo === "CUSTO" && !m.linhaId).reduce((s, m) => s + m.valorCentavos, 0);
  const receitaSemLinha = lista.filter((m) => m.tipo === "RECEITA" && !m.linhaId).reduce((s, m) => s + m.valorCentavos, 0);
  const porLinha = [...linhas, { id: null as string | null, nome: "Sem linha" }].map((l) => {
    const daLinha = lista.filter((m) => m.linhaId === l.id && (l.id !== null || m.tipo === "RECEITA"));
    const receita = daLinha.filter((m) => m.tipo === "RECEITA").reduce((s, m) => s + m.valorCentavos, 0);
    const custoDireto = daLinha.filter((m) => m.tipo === "CUSTO").reduce((s, m) => s + m.valorCentavos, 0);
    const rateio = receitaTotal > 0 ? Math.round((custoGeral * receita) / receitaTotal) : 0;
    const custo = custoDireto + rateio;
    // um atendimento por OS/obra/laudo; cada mês de contrato e cada lançamento sem referência contam separado
    const atendimentos = new Set(daLinha.filter((m) => m.tipo === "RECEITA").map((m, i) => (m.referencia && m.origem !== "CONTRATO" ? `${m.origem}|${m.referencia}` : `${m.origem}|${m.referencia ?? ""}|${m.data.getTime()}|${i}`))).size;
    return { id: l.id, nome: l.nome, receitaCentavos: receita, custoCentavos: custo, rateioCentavos: rateio, margem: receita > 0 ? (receita - custo) / receita : null, atendimentos, ticketMedioCentavos: atendimentos ? Math.round(receita / atendimentos) : null };
  }).filter((l) => l.receitaCentavos > 0 || l.custoCentavos > 0);
  const custoTotal = lista.filter((m) => m.tipo === "CUSTO").reduce((s, m) => s + m.valorCentavos, 0);
  return { porLinha, receitaCentavos: receitaTotal, custoCentavos: custoTotal, receitaSemLinhaCentavos: receitaSemLinha, margem: receitaTotal > 0 ? (receitaTotal - custoTotal) / receitaTotal : null };
}

export async function resultado(ctx: Contexto, de: Date, ate: Date) {
  exigirPerfil(ctx, ...GEREM);
  const [mov, linhas] = await Promise.all([movimentos(ctx.empresaId, de, ate), linhasOrdenadas(ctx.empresaId)]);
  return { movimentos: mov, ...calcularPorLinha(mov, linhas) };
}

/** Margem por obra: valor da obra menos material e mão de obra das OS dela (todas, não só do período). */
export async function margemPorObra(empresaId: string, de: Date, ate: Date) {
  const db = dbDaEmpresa(empresaId);
  const obras = await db.projeto.findMany({ where: { status: { in: ["ATIVO", "CONCLUIDO"] }, OR: [{ concluidoEm: null }, { concluidoEm: { gte: de, lt: ate } }] }, orderBy: { numero: "desc" }, take: 50 });
  const [ordens, custos] = await Promise.all([
    db.ordemServico.findMany({ where: { projetoId: { in: obras.map((o) => o.id) }, status: "CONCLUIDA" }, include: { itens: true } }),
    db.usuario.findMany({ where: { custoHoraCentavos: { not: null } }, select: { id: true, custoHoraCentavos: true } }),
  ]);
  return obras.map((p) => {
    const os = ordens.filter((o) => o.projetoId === p.id);
    const material = os.reduce((s, o) => s + soma(o.itens, "custoUnitCentavos"), 0);
    const mao = os.reduce((s, o) => {
      const ch = custos.find((u) => u.id === o.tecnicoId)?.custoHoraCentavos ?? 0;
      return s + Math.round((minutosOS(o) / 60) * ch);
    }, 0);
    const custo = material + mao;
    return { id: p.id, numero: p.numero, titulo: p.titulo, status: p.status, valorCentavos: p.valorCentavos, custoCentavos: custo, margem: p.valorCentavos > 0 ? (p.valorCentavos - custo) / p.valorCentavos : null };
  });
}

/** Célula de planilha segura: aspas escapadas e fórmula neutralizada (=, +, -, @ no início). */
export function celula(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const fmtDataCsv = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
const reaisCsv = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** Planilha (CSV com ; e vírgula decimal, abre direto no Excel em português) para o sistema fiscal/contábil do cliente. */
export async function exportarCsv(ctx: Contexto, de: Date, ate: Date) {
  exigirPerfil(ctx, ...GEREM);
  const [mov, linhas] = await Promise.all([movimentos(ctx.empresaId, de, ate), linhasOrdenadas(ctx.empresaId)]);
  const cab = ["Data", "Tipo", "Origem", "Descrição", "Linha", "Cliente", "Valor (R$)", "Referência"];
  const corpo = mov.map((m) => [
    fmtDataCsv.format(m.data), m.tipo === "RECEITA" ? "Receita" : "Custo", ROTULO_ORIGEM[m.origem], m.descricao,
    linhas.find((l) => l.id === m.linhaId)?.nome ?? "", m.cliente ?? "", reaisCsv(m.valorCentavos), m.referencia ?? "",
  ]);
  const nota = ["Relatório gerencial. Não é documento fiscal."];
  return "﻿" + [nota, cab, ...corpo].map((l) => l.map((c, i) => (i === 6 ? c : celula(c))).join(";")).join("\r\n") + "\r\n";
}
