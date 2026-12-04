import { dbDaEmpresa } from "@/lib/db";
import { hojeIso } from "@/lib/datas";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio } from "./erros";
import { margemPorObra, minutosOS, movimentos, resultadoPorLinha } from "./financeiro";
import { metricasOS } from "./ordens";
import { custosFrota } from "./frota";
import { carteiraVencimentos } from "./laudos";
import { diasParadosPorOrgao, listarProcessos } from "./orgaos";
import { quadroEquipe } from "./pessoas";
import { espelhosInternos } from "./ponto";
import { alertasFerramentas } from "./ferramentas";
import { diasDoPrazo } from "./configuracao";

const VEEM = ["FINANCEIRO", "GESTOR_COMERCIAL"] as const;
const DIA = 86_400_000;
/** Período máximo do painel (o espelho de ponto aceita até 62 dias). */
const MAXIMO_DIAS = 62;
/** Veículo "caro" quando o custo por km passa a média da frota nesta proporção. */
const FATOR_VEICULO_CARO = 1.3;


const taxa = (a: number, b: number) => (b > 0 ? a / b : null);

function agrupar<T>(itens: T[], chave: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const i of itens) m.set(chave(i), [...(m.get(chave(i)) ?? []), i]);
  return m;
}

/** 1. Chegada no plantão: média de minutos da abertura à chegada e % dentro da promessa. */
function resumoPlantao(chamados: { abertoEm: Date; chegadaEm: Date | null; prazoChegada: Date }[]) {
  const chegadas = chamados.map((c) => ({ min: (c.chegadaEm!.getTime() - c.abertoEm.getTime()) / 60_000, noPrazo: c.chegadaEm! <= c.prazoChegada }));
  return {
    atendidos: chegadas.length,
    mediaMin: chegadas.length ? Math.round(chegadas.reduce((s, c) => s + c.min, 0) / chegadas.length) : null,
    dentroDoPrazo: taxa(chegadas.filter((c) => c.noPrazo).length, chegadas.length),
  };
}

/** 11. Conversão: dos orçamentos enviados no período, quantos foram aprovados. */
function converter(lista: { status: string }[]) {
  const aprovados = lista.filter((o) => o.status === "APROVADO").length;
  return { enviados: lista.length, aprovados, taxa: taxa(aprovados, lista.length) };
}

/**
 * Os números do resumo do painel num período (mesmas fórmulas do painel), para comparar com o período anterior.
 * Mais leve que indicadoresDono: só receita, margem, plantão, 1ª visita e conversão.
 */
export async function resumoComparavel(ctx: Contexto, de: Date, ate: Date, agora = new Date()) {
  exigirPerfil(ctx, ...VEEM);
  if (!(ate > de) || ate.getTime() - de.getTime() > MAXIMO_DIAS * DIA) throw new ErroDominio("INVALIDO", `Período de até ${MAXIMO_DIAS} dias.`);
  const db = dbDaEmpresa(ctx.empresaId);
  const [mov, os, chamados, enviados] = await Promise.all([
    movimentos(ctx.empresaId, de, new Date(Math.max(de.getTime() + 1, Math.min(ate.getTime(), agora.getTime())))),
    metricasOS(ctx, de, ate),
    db.chamado.findMany({ where: { chegadaEm: { gte: de, lt: ate } }, select: { abertoEm: true, chegadaEm: true, prazoChegada: true } }),
    db.orcamento.findMany({ where: { enviadoEm: { gte: de, lt: ate } }, select: { status: true } }),
  ]);
  const r = await resultadoPorLinha(ctx.empresaId, de, ate, mov);
  return {
    receitaCentavos: r.receitaCentavos,
    margem: r.margem,
    plantao: resumoPlantao(chamados),
    primeiraVisita: os.concluidas ? os.primeiraVisita : null,
    conversao: converter(enviados).taxa,
  };
}

/** Os 15 indicadores do dono, com dados reais do período. */
export async function indicadoresDono(ctx: Contexto, de: Date, ate: Date, agora = new Date()) {
  exigirPerfil(ctx, ...VEEM);
  if (!(ate > de) || ate.getTime() - de.getTime() > MAXIMO_DIAS * DIA) throw new ErroDominio("INVALIDO", `Período de até ${MAXIMO_DIAS} dias.`);
  const empresaId = ctx.empresaId;
  const db = dbDaEmpresa(empresaId);

  const [mov, obras, os, frota, carteira, orgaos, equipe, chamados, enviados, leads, aprovados, tecnicos, osTecnicos] = await Promise.all([
    // Realizado só até agora (contas com competência futura não entram), como na diretoria e no placar.
    movimentos(empresaId, de, new Date(Math.max(de.getTime() + 1, Math.min(ate.getTime(), agora.getTime())))),
    margemPorObra(empresaId, de, ate),
    metricasOS(ctx, de, ate),
    custosFrota(ctx, de, ate),
    carteiraVencimentos(ctx, agora),
    diasParadosPorOrgao(ctx, de, ate),
    quadroEquipe(empresaId, agora),
    db.chamado.findMany({ where: { chegadaEm: { gte: de, lt: ate } }, select: { abertoEm: true, chegadaEm: true, prazoChegada: true } }),
    db.orcamento.findMany({ where: { enviadoEm: { gte: de, lt: ate } }, select: { status: true, linhaId: true, vendedorId: true, clienteId: true } }),
    db.lead.findMany({ where: { criadoEm: { gte: de, lt: ate } }, select: { origem: true, bairro: true } }),
    db.orcamento.findMany({ where: { status: "APROVADO", aprovadoEm: { gte: de, lt: ate } }, select: { clienteId: true } }),
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "TECNICO" } }, select: { id: true, nome: true, custoHoraCentavos: true } }),
    db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: de, lt: ate }, tecnicoId: { not: null } }, select: { tecnicoId: true, iniciadaEm: true, concluidaEm: true, duracaoMin: true } }),
  ]);
  const deIso = hojeIso(de);
  const ateIso = hojeIso(new Date(ate.getTime() - 1));
  const [resultado, espelhoPorId, vendedores, clientesOrc, linhas] = await Promise.all([
    resultadoPorLinha(empresaId, de, ate, mov),
    espelhosInternos(empresaId, tecnicos.map((t) => t.id), deIso, ateIso),
    db.usuario.findMany({ where: { id: { in: [...new Set(enviados.map((o) => o.vendedorId))] } }, select: { id: true, nome: true, perfis: true } }),
    db.cliente.findMany({ where: { id: { in: [...new Set([...enviados, ...aprovados].map((o) => o.clienteId))] } }, select: { id: true, origem: true } }),
    db.linhaServico.findMany({ select: { id: true, nome: true }, orderBy: { ordem: "asc" } }),
  ]);

  // 1. Chegada no plantão
  const plantao = resumoPlantao(chamados);

  // 5 e 6. Produtividade e horas extras (ponto é gerencial)
  const espelhos = tecnicos.flatMap((t) => {
    const e = espelhoPorId.get(t.id);
    return e ? [{ t, e }] : [];
  });
  const porTecnico = espelhos.map(({ t, e }) => {
    const emOsMin = osTecnicos.filter((o) => o.tecnicoId === t.id).reduce((s, o) => s + minutosOS(o), 0);
    return { id: t.id, nome: t.nome, trabalhadoMin: e.totais.trabalhadoMin, emOsMin: Math.round(emOsMin), produtividade: taxa(emOsMin, e.totais.trabalhadoMin), extraMin: e.totais.extraMin, extraCentavos: e.totais.extraCentavos, sobreavisoMin: e.totais.sobreavisoMin };
  });
  const trabalhadoTotal = porTecnico.reduce((s, t) => s + t.trabalhadoMin, 0);
  const horasExtras = {
    minutos: porTecnico.reduce((s, t) => s + t.extraMin, 0),
    centavos: porTecnico.reduce((s, t) => s + (t.extraCentavos ?? 0), 0),
    semCustoHora: porTecnico.filter((t) => t.extraMin > 0 && t.extraCentavos === null).map((t) => t.nome),
    maior: ([...porTecnico].sort((a, b) => b.extraMin - a.extraMin)[0] as (typeof porTecnico)[number] | undefined) ?? null,
  };

  // 7 e 8. Frota
  const comKm = frota.veiculos.filter((v) => v.custoPorKmCentavos !== null);
  const caros = frota.mediaPorKmCentavos ? comKm.filter((v) => v.custoPorKmCentavos! > frota.mediaPorKmCentavos! * FATOR_VEICULO_CARO) : [];

  // 11. Conversão de orçamento
  const conv = converter;
  const tipoVendedor = (id: string) => (vendedores.find((v) => v.id === id)?.perfis.includes("VENDEDOR_EXTERNO") ? "Externo" : "Interno");
  const origemCliente = (id: string) => clientesOrc.find((c) => c.id === id)?.origem ?? "SEM_ORIGEM";
  const conversao = {
    geral: conv(enviados),
    porLinha: [...agrupar(enviados, (o) => o.linhaId ?? "")].map(([id, l]) => ({ nome: linhas.find((x) => x.id === id)?.nome ?? "Sem linha", ...conv(l) })),
    porOrigem: [...agrupar(enviados, (o) => origemCliente(o.clienteId))].map(([origem, l]) => ({ nome: origem, ...conv(l) })),
    porVendedor: [...agrupar(enviados, (o) => o.vendedorId)].map(([id, l]) => ({ id, nome: vendedores.find((v) => v.id === id)?.nome ?? "—", tipo: tipoVendedor(id), ...conv(l) })).sort((a, b) => a.tipo.localeCompare(b.tipo) || b.enviados - a.enviados),
    porTipoVendedor: [...agrupar(enviados, (o) => tipoVendedor(o.vendedorId))].map(([tipo, l]) => ({ nome: tipo, ...conv(l) })),
  };

  // 13. Origem dos clientes
  const contar = (xs: string[]) => [...agrupar(xs, (x) => x)].map(([nome, l]) => ({ nome, quantidade: l.length })).sort((a, b) => b.quantidade - a.quantidade);
  const origem = {
    leadsPorCanal: contar(leads.map((l) => l.origem)),
    leadsPorBairro: contar(leads.map((l) => l.bairro?.trim() || "Sem bairro")).slice(0, 10),
    vendasPorCanal: contar(aprovados.map((o) => origemCliente(o.clienteId))),
  };

  // 15. Equipe em dia com segurança
  const emDia = equipe.filter((t) => t.apto && t.epiVencendo.length === 0 && t.treinamentoVencendo.every((x) => x.validoAte > agora));
  const seguranca = { emDia: emDia.length, total: equipe.length, taxa: taxa(emDia.length, equipe.length), pendentes: equipe.filter((t) => !emDia.includes(t)).map((t) => ({ nome: t.nome, faltando: t.faltando, epiVencendo: t.epiVencendo.length })) };

  const laudos = {
    vencidos: carteira.vencidos.length,
    ate30: carteira.ate30.length,
    ate60: carteira.ate60.length,
    ate90: carteira.ate90.length,
    valorEmRiscoCentavos: carteira.valorEmRisco,
  };

  return {
    plantao, // 1
    primeiraVisita: { taxa: os.concluidas ? os.primeiraVisita : null, concluidas: os.concluidas }, // 2
    receitaPorLinha: resultado, // 3 (e 12: ticket médio por linha)
    margemPorObra: obras, // 4
    produtividade: { taxa: taxa(porTecnico.reduce((s, t) => s + t.emOsMin, 0), trabalhadoTotal), porTecnico }, // 5
    horasExtras, // 6
    frota: { mediaPorKmCentavos: frota.mediaPorKmCentavos, veiculos: frota.veiculos }, // 7
    veiculosCaros: caros, // 8
    retrabalho: { taxa: os.concluidas ? os.retrabalho : null, retornos: os.retornos }, // 9
    laudos, // 10
    conversao, // 11
    origem, // 13
    orgaos, // 14
    seguranca, // 15
  };
}

/** "Decida hoje": o que pede ação agora, com link. Só itens reais (lista vazia quando está tudo em dia). */
export async function decidaHoje(ctx: Contexto, agora = new Date()) {
  exigirPerfil(ctx, ...VEEM);
  const db = dbDaEmpresa(ctx.empresaId);
  const diasRetorno = await diasDoPrazo(ctx.empresaId, "orcamento.followup");
  const semRetornoDesde = new Date(agora.getTime() - diasRetorno * DIA);
  const [carteira, processos, semRetorno, osAtrasadas, ferr, contas] = await Promise.all([
    carteiraVencimentos(ctx, agora),
    listarProcessos(ctx, { abertos: true }, agora),
    db.orcamento.count({ where: { status: "ENVIADO", enviadoEm: { lt: semRetornoDesde } } }),
    db.ordemServico.count({ where: { status: "AGENDADA", agendadaPara: { lt: new Date(agora.getTime() - DIA) } } }),
    alertasFerramentas(ctx, agora),
    db.lancamento.count({ where: { pagoEm: null, canceladoEm: null, vencimento: { lt: agora } } }),
  ]);
  const itens: { destaque: string; texto: string; href: string }[] = [];
  const n60 = carteira.vencidos.length + carteira.ate30.length + carteira.ate60.length;
  if (n60) itens.push({ destaque: `${n60} laudo${n60 > 1 ? "s" : ""} de clientes`, texto: "vencidos ou vencendo em 60 dias", href: "/laudos/vencimentos" });
  const atrasados = processos.filter((p) => p.atrasado);
  if (atrasados.length) itens.push({ destaque: `${atrasados.length} processo${atrasados.length > 1 ? "s" : ""} em órgão`, texto: "com prazo de resposta estourado", href: "/orgaos" });
  if (semRetorno) itens.push({ destaque: `${semRetorno} orçamento${semRetorno > 1 ? "s" : ""}`, texto: `enviados há mais de ${diasRetorno} dia${diasRetorno === 1 ? "" : "s"} sem resposta`, href: "/comercial" });
  if (osAtrasadas) itens.push({ destaque: `${osAtrasadas} OS`, texto: "agendadas para antes de ontem e não iniciadas", href: "/ordens-de-servico" });
  const cal = ferr.calibracaoVencendo.length;
  if (cal) itens.push({ destaque: `${cal} instrumento${cal > 1 ? "s" : ""}`, texto: "com calibração vencendo", href: "/ferramentas" });
  if (contas) itens.push({ destaque: `${contas} conta${contas > 1 ? "s" : ""}`, texto: "vencida(s) sem baixa no financeiro", href: "/financeiro" });
  return itens;
}
