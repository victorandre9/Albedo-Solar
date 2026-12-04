import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { diasUteisDoMes, mediana, progressoMeta, type Progresso } from "@/lib/metas-calculo";
import { temPerfil } from "@/lib/permissoes";
import { exigirDono, exigirPerfil, type Contexto } from "./contexto";
import { limitesMes } from "./comissoes";
import { naoEncontrado, proibido, validar } from "./erros";
import { retornosNaJanela } from "./ordens";
import { inicioDeHoje } from "@/lib/datas";
import { metasDoIndicador } from "./placar";

const D = 86_400_000;
const mesValido = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês no formato AAAA-MM.");
const fracao = (parte: number, total: number) => (total ? parte / total : null);
const minutos = (de: Date, ate: Date) => (ate.getTime() - de.getTime()) / 60_000;

async function base(empresaId: string, mes: string, agora: Date) {
  validar(mesValido, mes);
  const { ini, fim } = limitesMes(mes);
  const db = dbDaEmpresa(empresaId);
  const empresa = await db.empresa.findFirst({
    select: { toleranciaRitmoPct: true, toleranciaAtrasoMin: true, metaChegadaNoPrazoPct: true, minutosMetaDespacho: true, minutosPromessaPlantao: true },
  });
  return { ini, fim, db, dias: diasUteisDoMes(mes, agora), empresa: empresa! };
}

// ---------------------------------------------------------------- Técnicos

export type DesempenhoTecnico = {
  id: string;
  nome: string;
  meta: Progresso;
  /** OS concluídas no mês (retornos de garantia não contam) */
  concluidas: number;
  /** concluídas sem retorno de garantia dentro da janela */
  primeiraVisita: number | null;
  retornos: number;
  chamados: number;
  chegadaNoPrazo: number | null;
  chegadaMedianaMin: number | null;
  /** OS agendadas iniciadas até a tolerância de atraso */
  pontualidade: number | null;
};

async function calcularTecnicos(empresaId: string, mes: string, agora: Date) {
  const { ini, fim, db, dias, empresa } = await base(empresaId, mes, agora);
  const [tecnicos, metas, concluidas, chegados] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "TECNICO" } }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.metaIndicador.findMany({ where: { mes, indicador: "OS_CONCLUIDAS" }, select: { usuarioId: true, valor: true } }),
    db.ordemServico.findMany({
      where: { status: "CONCLUIDA", concluidaEm: { gte: ini, lt: fim }, tipo: { not: "RETORNO_GARANTIA" } },
      select: { id: true, tecnicoId: true, concluidaEm: true, chamadoId: true, agendadaPara: true, iniciadaEm: true },
    }),
    db.chamado.findMany({ where: { chegadaEm: { gte: ini, lt: fim } }, select: { tecnicoId: true, abertoEm: true, chegadaEm: true, prazoChegada: true } }),
  ]);
  const { comRetorno, janelaDias } = await retornosNaJanela(db, concluidas);
  const tol = empresa.toleranciaAtrasoMin * 60_000;
  const lista: DesempenhoTecnico[] = tecnicos.map((t) => {
    const minhas = concluidas.filter((c) => c.tecnicoId === t.id);
    const ret = minhas.filter((c) => comRetorno.has(c.id)).length;
    const agendadas = minhas.filter((c) => !c.chamadoId && c.agendadaPara && c.iniciadaEm);
    const meusChamados = chegados.filter((c) => c.tecnicoId === t.id);
    return {
      id: t.id,
      nome: t.nome,
      meta: progressoMeta({ meta: metas.find((m) => m.usuarioId === t.id)?.valor ?? 0, realizado: minhas.length, dias, toleranciaPct: empresa.toleranciaRitmoPct }),
      concluidas: minhas.length,
      primeiraVisita: fracao(minhas.length - ret, minhas.length),
      retornos: ret,
      chamados: meusChamados.length,
      chegadaNoPrazo: fracao(meusChamados.filter((c) => c.chegadaEm! <= c.prazoChegada).length, meusChamados.length),
      chegadaMedianaMin: mediana(meusChamados.map((c) => minutos(c.abertoEm, c.chegadaEm!))),
      pontualidade: fracao(agendadas.filter((c) => c.iniciadaEm!.getTime() <= c.agendadaPara!.getTime() + tol).length, agendadas.length),
    };
  });
  // Totais da equipe vêm das consultas (OS de técnico desligado ou sem técnico também contam).
  const totais = {
    metaOs: metas.reduce((a, m) => a + m.valor, 0),
    concluidas: concluidas.length,
    retornos: comRetorno.size,
    chamados: chegados.length,
    noPrazo: chegados.filter((c) => c.chegadaEm! <= c.prazoChegada).length,
  };
  return { dias, empresa, lista, janelaDias, totais };
}

/** Equipe técnica do mês. Diretoria e engenharia veem todos. */
export async function painelTecnicos(ctx: Contexto, mes: string, agora = new Date()) {
  exigirPerfil(ctx, "ENGENHEIRO");
  const [r, meta] = await Promise.all([calcularTecnicos(ctx.empresaId, mes, agora), metasDoIndicador(dbDaEmpresa(ctx.empresaId), [mes])]);
  const t = r.totais;
  // Teto de retrabalho do placar vira a meta de 1ª visita; sem meta, 90%.
  const teto = meta("RETRABALHO", mes);
  const soma = { meta: t.metaOs, realizado: t.concluidas };
  const total = t.concluidas;
  const retornos = t.retornos;
  const chamados = t.chamados;
  const noPrazo = t.noPrazo;
  return {
    mes,
    dias: r.dias,
    janelaDias: r.janelaDias,
    toleranciaAtrasoMin: r.empresa.toleranciaAtrasoMin,
    equipe: progressoMeta({ ...soma, dias: r.dias, toleranciaPct: r.empresa.toleranciaRitmoPct }),
    primeiraVisita: fracao(total - retornos, total),
    metaPrimeiraVisita: teto != null ? 1 - teto : 0.9,
    chegadaNoPrazo: fracao(noPrazo, chamados),
    retornos,
    tecnicos: r.lista,
  };
}

/** Desempenho do próprio técnico (ou de um técnico, para diretoria e engenharia). */
export async function desempenhoTecnico(ctx: Contexto, mes: string, tecnicoId = ctx.usuarioId, agora = new Date()) {
  if (tecnicoId !== ctx.usuarioId && !temPerfil(ctx.perfis, "DONO", "ENGENHEIRO")) throw proibido();
  const r = await calcularTecnicos(ctx.empresaId, mes, agora);
  const t = r.lista.find((x) => x.id === tecnicoId);
  if (!t) throw naoEncontrado("Técnico");
  return { ...t, dias: r.dias, janelaDias: r.janelaDias, toleranciaAtrasoMin: r.empresa.toleranciaAtrasoMin, mes };
}

// ---------------------------------------------------------------- Engenharia

export type DesempenhoEngenheiro = {
  id: string;
  nome: string;
  meta: Progresso;
  emitidos: number;
  comArt: number | null;
  /** mediana de dias entre a inspeção e a emissão */
  prazoEmissaoDias: number | null;
  rascunhos: number;
  rascunhoMaisAntigoDias: number | null;
};

/** Laudos, carteira de vencimentos, processos nos órgãos e obras. */
export async function painelEngenharia(ctx: Contexto, mes: string, agora = new Date()) {
  exigirPerfil(ctx, "ENGENHEIRO");
  const { ini, fim, db, dias, empresa } = await base(ctx.empresaId, mes, agora);
  const [engenheiros, metas, emitidos, rascunhos, carteira, abertos, encerrados, obras] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "ENGENHEIRO" } }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.metaIndicador.findMany({ where: { mes, indicador: "LAUDOS" }, select: { usuarioId: true, valor: true } }),
    db.laudo.findMany({ where: { status: "EMITIDO", emitidoEm: { gte: ini, lt: fim } }, select: { responsavelId: true, artId: true, dataInspecao: true, emitidoEm: true } }),
    db.laudo.findMany({ where: { status: "RASCUNHO" }, select: { responsavelId: true, criadoEm: true } }),
    db.laudo.findMany({
      where: { status: "EMITIDO", validoAte: { gte: new Date(agora.getTime() - 90 * D), lte: new Date(agora.getTime() + 90 * D) } },
      select: { id: true, validoAte: true, valorCentavos: true, propostaRenovacaoId: true },
    }),
    db.processoOrgao.findMany({ where: { status: { in: ["ABERTO", "EM_ANALISE", "EXIGENCIA"] } }, select: { status: true, prazoResposta: true, abertoEm: true } }),
    db.processoOrgao.findMany({
      where: { status: { in: ["APROVADO", "REPROVADO"] }, encerradoEm: { gte: new Date(agora.getTime() - 180 * D) } },
      select: { status: true, eventos: { where: { status: "EXIGENCIA" }, select: { id: true }, take: 1 } },
    }),
    db.projeto.findMany({ where: { status: "ATIVO" }, select: { previsaoEntrega: true } }),
  ]);
  const renovados = new Set(
    (await db.laudo.findMany({ where: { renovacaoDeId: { in: carteira.map((l) => l.id) }, status: { not: "CANCELADO" } }, select: { renovacaoDeId: true } })).map((r) => r.renovacaoDeId),
  );
  const pendentes = carteira.filter((l) => !renovados.has(l.id)).map((l) => ({ ...l, dias: Math.ceil((l.validoAte!.getTime() - agora.getTime()) / D) }));
  const faixa = (f: (d: number) => boolean) => {
    const xs = pendentes.filter((l) => f(l.dias));
    return { quantidade: xs.length, valorCentavos: xs.reduce((s, l) => s + l.valorCentavos, 0), comProposta: xs.filter((l) => l.propostaRenovacaoId).length };
  };

  const lista: DesempenhoEngenheiro[] = engenheiros.map((e) => {
    const meus = emitidos.filter((l) => l.responsavelId === e.id);
    const meusRascunhos = rascunhos.filter((l) => l.responsavelId === e.id);
    const maisAntigo = meusRascunhos.reduce<Date | null>((m, l) => (!m || l.criadoEm < m ? l.criadoEm : m), null);
    return {
      id: e.id,
      nome: e.nome,
      meta: progressoMeta({ meta: metas.find((m) => m.usuarioId === e.id)?.valor ?? 0, realizado: meus.length, dias, toleranciaPct: empresa.toleranciaRitmoPct }),
      emitidos: meus.length,
      comArt: fracao(meus.filter((l) => l.artId).length, meus.length),
      prazoEmissaoDias: mediana(meus.map((l) => Math.max(0, (l.emitidoEm!.getTime() - l.dataInspecao.getTime()) / D))),
      rascunhos: meusRascunhos.length,
      rascunhoMaisAntigoDias: maisAntigo ? Math.floor((agora.getTime() - maisAntigo.getTime()) / D) : null,
    };
  });
  const soma = { meta: metas.reduce((a, m) => a + m.valor, 0), realizado: emitidos.length };
  return {
    mes,
    dias,
    laudos: progressoMeta({ ...soma, dias, toleranciaPct: empresa.toleranciaRitmoPct }),
    engenheiros: lista,
    carteira: {
      vencidos: faixa((d) => d < 0),
      ate30: faixa((d) => d >= 0 && d <= 30),
      ate60: faixa((d) => d > 30 && d <= 60),
      ate90: faixa((d) => d > 60),
    },
    processos: {
      emAndamento: abertos.length,
      aguardandoOrgao: abertos.filter((p) => p.status !== "EXIGENCIA").length,
      emExigencia: abertos.filter((p) => p.status === "EXIGENCIA").length,
      prazoVencido: abertos.filter((p) => p.status !== "EXIGENCIA" && p.prazoResposta && p.prazoResposta < agora).length,
      aprovacaoDePrimeira: fracao(encerrados.filter((p) => p.status === "APROVADO" && p.eventos.length === 0).length, encerrados.length),
      encerrados: encerrados.length,
    },
    obras: { ativas: obras.length, atrasadas: obras.filter((o) => o.previsaoEntrega && o.previsaoEntrega < inicioDeHoje(agora)).length },
  };
}

// ---------------------------------------------------------------- Atendimento

export type DesempenhoAtendente = {
  id: string;
  nome: string;
  abertos: number;
  despachoMedianoMin: number | null;
  despachoNaMeta: number | null;
  chegadaNoPrazo: number | null;
  cancelados: number;
};

/** Plantão 24h: tempo até despachar e chegada dentro da promessa, contra as metas da empresa. */
export async function painelAtendimento(ctx: Contexto, mes: string, agora = new Date()) {
  exigirPerfil(ctx, "ATENDENTE", "ENGENHEIRO");
  const { ini, fim, db, dias, empresa } = await base(ctx.empresaId, mes, agora);
  const [atendentes, chamados, emAberto, chegadas] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "ATENDENTE" } }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.chamado.findMany({
      where: { abertoEm: { gte: ini, lt: fim } },
      select: { atendenteId: true, urgencia: true, status: true, abertoEm: true, despachadoEm: true, chegadaEm: true, prazoChegada: true },
    }),
    db.chamado.count({ where: { status: { in: ["ABERTO", "DESPACHADO", "A_CAMINHO", "NO_LOCAL"] } } }),
    // Mesma regra do placar: chegou no mês, ou venceu no mês sem ninguém chegar.
    db.chamado.findMany({
      where: { OR: [{ chegadaEm: { gte: ini, lt: fim } }, { chegadaEm: null, status: { not: "CANCELADO" }, prazoChegada: { gte: ini, lt: new Date(Math.min(fim.getTime(), agora.getTime())) } }] },
      select: { atendenteId: true, chegadaEm: true, prazoChegada: true },
    }),
  ]);
  const metaDespacho = empresa.minutosMetaDespacho;
  const resumo = (xs: typeof chamados, atendenteId?: string) => {
    const despachados = xs.filter((c) => c.despachadoEm);
    const chegados = chegadas.filter((c) => atendenteId === undefined || c.atendenteId === atendenteId);
    const tempos = despachados.map((c) => minutos(c.abertoEm, c.despachadoEm!));
    return {
      abertos: xs.length,
      despachoMedianoMin: mediana(tempos),
      despachoNaMeta: fracao(tempos.filter((t) => t <= metaDespacho).length, tempos.length),
      chegadaNoPrazo: fracao(chegados.filter((c) => c.chegadaEm && c.chegadaEm <= c.prazoChegada).length, chegados.length),
      cancelados: xs.filter((c) => c.status === "CANCELADO").length,
    };
  };
  const urgencias = ["EMERGENCIA", "URGENTE", "AGENDAR", "CEMIG"] as const;
  return {
    mes,
    dias,
    metas: { chegadaNoPrazo: empresa.metaChegadaNoPrazoPct / 100, despachoMin: metaDespacho, promessaMin: empresa.minutosPromessaPlantao },
    total: { ...resumo(chamados), emAberto },
    porUrgencia: urgencias.map((u) => ({ urgencia: u, quantidade: chamados.filter((c) => c.urgencia === u).length })),
    atendentes: atendentes.map((a): DesempenhoAtendente => ({ id: a.id, nome: a.nome, ...resumo(chamados.filter((c) => c.atendenteId === a.id), a.id) })),
  };
}

// ---------------------------------------------------------------- Metas

const valorMeta = z.number().int().min(0).max(100_000);

/** Meta mensal de OS concluídas (técnico) ou laudos emitidos (engenheiro). Zero remove. */
export async function definirMetaOperacao(ctx: Contexto, mes: string, usuarioId: string, valor: number) {
  validar(mesValido, mes);
  const v = validar(valorMeta, valor);
  const u = await dbDaEmpresa(ctx.empresaId).usuario.findFirst({ where: { id: usuarioId, perfis: { hasSome: ["TECNICO", "ENGENHEIRO"] } }, select: { perfis: true } });
  if (!u) throw naoEncontrado("Pessoa");
  const indicador = u.perfis.includes("TECNICO") ? ("OS_CONCLUIDAS" as const) : ("LAUDOS" as const);
  if (indicador === "LAUDOS") exigirDono(ctx);
  else exigirPerfil(ctx, "ENGENHEIRO");
  if (v === 0) await prisma.metaIndicador.deleteMany({ where: { empresaId: ctx.empresaId, usuarioId, mes, indicador } });
  else
    await prisma.metaIndicador.upsert({
      where: { usuarioId_mes_indicador: { usuarioId, mes, indicador } },
      create: { empresaId: ctx.empresaId, usuarioId, mes, indicador, valor: v },
      update: { valor: v },
    });
}
