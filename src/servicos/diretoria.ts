import { z } from "zod";
import { inicioDeHoje } from "@/lib/datas";
import { dbDaEmpresa } from "@/lib/db";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { diasUteisDoMes, progressoMeta } from "@/lib/metas-calculo";
import { exigirDono, exigirPerfil, type Contexto } from "./contexto";
import { limitesMes } from "./comissoes";
import { movimentos } from "./financeiro";
import { validar } from "./erros";
import { diasDoPrazo } from "./configuracao";
import { metasDoIndicador } from "./placar";

const DIA = 86_400_000;
const mesValido = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês no formato AAAA-MM.");

function mesesAntes(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export type FaixaFluxo = { rotulo: string; entradasCentavos: number; saidasCentavos: number; saldoCentavos: number; contratosCentavos: number; servicosCentavos: number; obrasCentavos: number };

/**
 * Visão executiva da diretoria e do financeiro: vendas × meta da empresa, resultado dos últimos meses,
 * receita recorrente, carteira de obras, contas vencidas e fluxo previsto em 30/60/90 dias.
 * Tudo gerencial (o fiscal fica no sistema do cliente).
 */
export async function visaoExecutiva(ctx: Contexto, mes: string, agora = new Date()) {
  exigirPerfil(ctx, "FINANCEIRO");
  validar(mesValido, mes);
  const serieMeses = mesesAntes(mes, 3);
  const { ini: iniSerie } = limitesMes(serieMeses[0]);
  const { ini, fim } = limitesMes(mes);
  const db = dbDaEmpresa(ctx.empresaId);
  const em90 = new Date(agora.getTime() + 90 * DIA);

  const [mov, empresa, metas, aprovados, abertos, contratos, obras, comissoes, metaPlacar] = await Promise.all([
    // Resultado só do que já aconteceu (contas com competência futura ficam no fluxo previsto).
    movimentos(ctx.empresaId, iniSerie, new Date(Math.max(iniSerie.getTime() + 1, Math.min(fim.getTime(), agora.getTime())))),
    db.empresa.findFirst({ select: { toleranciaRitmoPct: true } }),
    db.meta.findMany({ where: { mes }, select: { valorCentavos: true } }),
    db.orcamento.findMany({
      where: { status: "APROVADO", aprovadoEm: { gte: ini, lt: fim } },
      select: { opcaoAprovadaId: true, opcoes: { select: { id: true, itens: { select: { quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } },
    }),
    db.lancamento.findMany({ where: { pagoEm: null, canceladoEm: null, vencimento: { not: null, lt: em90 } }, select: { tipo: true, valorCentavos: true, vencimento: true } }),
    db.contrato.findMany({ where: { status: "ATIVO" }, select: { valorMensalCentavos: true } }),
    db.projeto.findMany({ where: { status: "ATIVO" }, select: { valorCentavos: true, previsaoEntrega: true } }),
    db.comissaoParcela.findMany({ where: { status: "LIBERADA" }, select: { valorCentavos: true } }),
    metasDoIndicador(db, serieMeses),
  ]);
  // Serviços já agendados (avulsos, sem obra nem contrato) também entram no caixa previsto.
  const agendadas = await db.ordemServico.findMany({
    where: { status: { in: ["AGENDADA", "EM_EXECUCAO"] }, projetoId: null, contratoId: null, tipo: { not: "RETORNO_GARANTIA" }, agendadaPara: { gte: agora, lt: em90 } },
    select: { agendadaPara: true, itens: { select: { quantidade: true, precoUnitCentavos: true } } },
  });

  // Resultado mês a mês (receita, custo e margem gerenciais).
  const serie = serieMeses.map((m) => {
    const l = limitesMes(m);
    const doMes = mov.filter((x) => x.data >= l.ini && x.data < l.fim);
    const receita = doMes.filter((x) => x.tipo === "RECEITA").reduce((s, x) => s + x.valorCentavos, 0);
    const custo = doMes.filter((x) => x.tipo === "CUSTO").reduce((s, x) => s + x.valorCentavos, 0);
    // Margem boa = meta de margem do placar no mês; sem meta, 30%.
    return { mes: m, receitaCentavos: receita, custoCentavos: custo, margem: receita > 0 ? (receita - custo) / receita : null, metaMargem: metaPlacar("MARGEM", m) ?? 0.3 };
  });
  const atual = serie[serie.length - 1];
  const anterior = serie[serie.length - 2];
  // Mês em andamento compara com o mesmo pedaço do mês anterior (dia 1 até o mesmo dia), não com o mês inteiro.
  const parcial = agora >= ini && agora < fim;
  const iniAnterior = limitesMes(anterior.mes).ini;
  const baseComparacao = parcial
    ? mov.filter((x) => x.tipo === "RECEITA" && x.data >= iniAnterior && x.data < new Date(iniAnterior.getTime() + (agora.getTime() - ini.getTime()))).reduce((t, x) => t + x.valorCentavos, 0)
    : anterior.receitaCentavos;

  // Vendas fechadas no mês × soma das metas de faturamento dos vendedores.
  const vendido = aprovados.reduce((s, o) => s + totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos, 0);
  const dias = diasUteisDoMes(mes, agora);
  const vendas = progressoMeta({ meta: metas.reduce((s, m) => s + m.valorCentavos, 0), realizado: vendido, dias, toleranciaPct: empresa?.toleranciaRitmoPct ?? 10 });

  const mrr = contratos.reduce((s, c) => s + c.valorMensalCentavos, 0);
  const somar = (xs: { valorCentavos: number }[]) => xs.reduce((s, x) => s + x.valorCentavos, 0);
  const vencidas = (tipo: "RECEITA" | "DESPESA") => abertos.filter((l) => l.tipo === tipo && l.vencimento! < agora);
  const aComissao = somar(comissoes);

  // Fluxo previsto: lançamentos em aberto por vencimento + mensalidades dos contratos + OS agendadas + obras a entregar
  // (atrasadas contam nos primeiros 30 dias); saem as contas e, nos primeiros 30 dias, as comissões liberadas.
  const fluxo: FaixaFluxo[] = [0, 1, 2].map((k) => {
    const de = new Date(agora.getTime() + k * 30 * DIA);
    const ate = new Date(agora.getTime() + (k + 1) * 30 * DIA);
    const na = (tipo: "RECEITA" | "DESPESA") => somar(abertos.filter((l) => l.tipo === tipo && l.vencimento! >= de && l.vencimento! < ate));
    const servicos = Math.round(agendadas.filter((o) => o.agendadaPara! >= de && o.agendadaPara! < ate).reduce((t, o) => t + o.itens.reduce((x, i) => x + i.quantidade * i.precoUnitCentavos, 0), 0));
    const entregas = somar(obras.filter((o) => o.previsaoEntrega && (k === 0 ? o.previsaoEntrega < ate : o.previsaoEntrega >= de && o.previsaoEntrega < ate)));
    const entradas = na("RECEITA") + mrr + servicos + entregas;
    const saidas = na("DESPESA") + (k === 0 ? aComissao : 0);
    return { rotulo: `${k * 30 + 1} a ${(k + 1) * 30} dias`, entradasCentavos: entradas, saidasCentavos: saidas, saldoCentavos: entradas - saidas, contratosCentavos: mrr, servicosCentavos: servicos, obrasCentavos: entregas };
  });

  return {
    mes,
    dias,
    vendas,
    serie,
    resultado: {
      receitaCentavos: atual.receitaCentavos,
      custoCentavos: atual.custoCentavos,
      margem: atual.margem,
      variacaoReceita: baseComparacao > 0 ? (atual.receitaCentavos - baseComparacao) / baseComparacao : null,
      /** true: a variação compara com os mesmos dias do mês anterior (mês em andamento) */
      comparacaoParcial: parcial,
    },
    recorrente: { contratos: contratos.length, mensalCentavos: mrr },
    obras: { ativas: obras.length, carteiraCentavos: somar(obras), atrasadas: obras.filter((o) => o.previsaoEntrega && o.previsaoEntrega < inicioDeHoje(agora)).length },
    vencidas: {
      receber: { quantidade: vencidas("RECEITA").length, valorCentavos: somar(vencidas("RECEITA")) },
      pagar: { quantidade: vencidas("DESPESA").length, valorCentavos: somar(vencidas("DESPESA")) },
      comissoesCentavos: aComissao,
    },
    fluxo,
  };
}

/** Pessoas, segurança e frota: o que pode parar a operação (só diretoria). */
export async function pessoasEFrota(ctx: Contexto, agora = new Date()) {
  exigirDono(ctx);
  const db = dbDaEmpresa(ctx.empresaId);
  const diasAviso = await diasDoPrazo(ctx.empresaId, "alerta.vencimento");
  const limiteAviso = new Date(agora.getTime() + diasAviso * DIA);
  const [ativos, treinamentos, correcoes, veiculos, ferramentas] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true }, select: { id: true, perfis: true } }),
    db.treinamento.findMany({ select: { usuarioId: true, tipo: true, validoAte: true } }),
    db.correcaoPonto.count({ where: { status: "PENDENTE" } }),
    db.veiculo.findMany({ where: { situacao: { not: "INATIVO" } }, select: { bloqueado: true, situacao: true, vencimentoLicenciamento: true, vencimentoSeguro: true, kmAtual: true, proximaRevisaoKm: true } }),
    db.ferramenta.findMany({ where: { estado: { not: "BAIXADO" } }, select: { estado: true, calibravel: true, calibracaoValidaAte: true } }),
  ]);
  // Último treinamento de cada pessoa por tipo vale.
  const validade = new Map<string, Date>();
  for (const t of treinamentos) {
    const k = `${t.usuarioId}|${t.tipo}`;
    if (!validade.has(k) || validade.get(k)! < t.validoAte) validade.set(k, t.validoAte);
  }
  const ids = new Set(ativos.map((u) => u.id));
  const vigentes = [...validade.entries()].filter(([k]) => ids.has(k.split("|")[0]));
  const campo = ativos.filter((u) => u.perfis.includes("TECNICO"));
  const nr10 = campo.filter((u) => (validade.get(`${u.id}|NR10`) ?? new Date(0)) >= agora).length;
  const vence = (d: Date | null) => d != null && d < limiteAviso;
  return {
    equipe: ativos.length,
    tecnicos: campo.length,
    nr10EmDia: nr10,
    treinamentosVencidos: vigentes.filter(([, v]) => v < agora).length,
    diasAviso,
    treinamentosVencendo: vigentes.filter(([, v]) => v >= agora && v < limiteAviso).length,
    correcoesPonto: correcoes,
    veiculos: veiculos.length,
    veiculosParados: veiculos.filter((v) => v.bloqueado || v.situacao === "MANUTENCAO").length,
    documentosVencendo: veiculos.filter((v) => vence(v.vencimentoLicenciamento) || vence(v.vencimentoSeguro)).length,
    revisaoPorKm: veiculos.filter((v) => v.proximaRevisaoKm != null && v.kmAtual >= v.proximaRevisaoKm - 500).length,
    ferramentasIndisponiveis: ferramentas.filter((f) => f.estado !== "BOM").length,
    calibracaoVencendo: ferramentas.filter((f) => f.calibravel && vence(f.calibracaoValidaAte)).length,
  };
}
