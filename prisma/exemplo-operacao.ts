/**
 * Dados de operação de EXEMPLO para a demonstração: metas de técnicos e engenharia,
 * chamados do plantão (com a OS de cada atendimento), OS agendadas com materiais,
 * retornos de garantia, laudos com ART, carteira de vencimentos, processos nos órgãos e obras.
 * Idempotente: cada mês só é gerado se ainda não tiver meta de OS de exemplo.
 */
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { hojeIso } from "@/lib/datas";
import type { Prisma, TipoLaudo, TipoOS, Urgencia } from "@/generated/prisma/client";

const DIA = 86_400_000;
const MIN = 60_000;
const novoId = () => randomBytes(12).toString("hex");

const TECNICOS = ["marcos", "diego", "felipe", "renato"] as const;
/** Produtividade relativa (uns acima, outros abaixo da meta). */
const FATOR: Record<string, number> = { marcos: 1.12, diego: 0.96, felipe: 0.78, renato: 1.03 };
/** Chance de retorno de garantia por técnico. */
const RETRABALHO: Record<string, number> = { marcos: 0.03, diego: 0.06, felipe: 0.12, renato: 0.05 };
/** Chance de chegar dentro da promessa. */
const PONTUAL: Record<string, number> = { marcos: 0.93, diego: 0.88, felipe: 0.74, renato: 0.9 };
const META_OS = 40;
const META_LAUDOS = 10;

const SINTOMAS = ["Sem energia no imóvel", "Disjuntor desarmando", "Cheiro de queimado no quadro", "Tomada esquentando", "Chuveiro sem aquecer", "Meia fase na rede", "Curto-circuito na cozinha", "Portão eletrônico sem energia"];
const SOLUCOES = ["Disjuntor substituído e circuito testado.", "Conexão refeita no quadro geral.", "Neutro reapertado no padrão de entrada.", "Resistência do chuveiro trocada.", "Circuito isolado e fiação substituída.", "Concessionária acionada; ramal normalizado."];
const AGENDADAS: { tipo: TipoOS; titulo: string; servico: string }[] = [
  { tipo: "MANUTENCAO", titulo: "Revisão do quadro de distribuição", servico: "Trocar disjuntor (exemplo)" },
  { tipo: "INSTALACAO", titulo: "Instalação de chuveiro", servico: "Instalar chuveiro (exemplo)" },
  { tipo: "INSTALACAO", titulo: "Instalação de carregador veicular", servico: "Instalação de carregador veicular (exemplo)" },
  { tipo: "VISITA_TECNICA", titulo: "Visita técnica para orçamento", servico: "Trocar disjuntor (exemplo)" },
  { tipo: "MANUTENCAO", titulo: "Manutenção preventiva", servico: "Trocar disjuntor (exemplo)" },
];
const TIPOS_LAUDO: [TipoLaudo, string][] = [["SPDA", "SPDA"], ["TERMOGRAFIA", "Termografia"], ["NR10_PRONTUARIO", "Prontuário NR-10"], ["ATERRAMENTO", "Aterramento"], ["INSTALACOES", "Instalações elétricas"]];

function sorteio(semente: string) {
  let s = [...semente].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 11);
  return () => ((s = (s * 1_664_525 + 1_013_904_223) >>> 0) / 2 ** 32);
}

function diasUteis(mes: string, limite: Date) {
  const [a, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const hoje = hojeIso(limite);
  const todos: string[] = [];
  for (let d = 1; d <= ultimo; d++) {
    const s = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    if (s !== 0 && s !== 6) todos.push(`${mes}-${String(d).padStart(2, "0")}`);
  }
  return { todos, ate: todos.filter((d) => d <= hoje) };
}
const em = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export async function operacaoDeExemplo(empresaId: string, dominio: string, agora = new Date()) {
  const usuarios = await prisma.usuario.findMany({ where: { empresaId, email: { endsWith: `@${dominio}` } }, select: { id: true, email: true } });
  const id = (apelido: string) => usuarios.find((u) => u.email === `${apelido}@${dominio}`)?.id;
  const atendentes = ["atendimento", "paula"].map(id).filter((x): x is string => Boolean(x));
  const engId = id("engenharia");
  const donoId = (await prisma.usuario.findFirst({ where: { empresaId, perfis: { has: "DONO" } }, select: { id: true } }))?.id;
  if (TECNICOS.some((t) => !id(t)) || !atendentes.length || !engId || !donoId) return;

  // Técnicos novos sem NR-10 não entrariam na escala: registra treinamento de exemplo.
  for (const t of TECNICOS) {
    if (!(await prisma.treinamento.findFirst({ where: { empresaId, usuarioId: id(t)!, tipo: "NR10" } }))) {
      const feito = new Date(agora.getTime() - 200 * DIA);
      await prisma.treinamento.create({ data: { empresaId, usuarioId: id(t)!, tipo: "NR10", realizadoEm: feito, validoAte: new Date(feito.getTime() + 730 * DIA), entidade: "Entidade de exemplo", registradoPor: donoId } });
    }
  }

  const clientes = await prisma.cliente.findMany({ where: { empresaId, nome: { endsWith: "(exemplo)" } }, select: { id: true, nome: true, telefone: true, whatsapp: true, imoveis: { select: { id: true, logradouro: true, numero: true, bairro: true }, take: 1 } } });
  if (!clientes.length) return;
  const servicos = await prisma.itemCatalogo.findMany({ where: { empresaId, tipo: "SERVICO" }, select: { id: true, nome: true, precoCentavos: true, custoCentavos: true } });
  const servico = (nome: string) => servicos.find((s) => s.nome === nome);
  const empresa = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { minutosPromessaPlantao: true, proximoNumeroChamado: true, proximoNumeroOS: true, proximoNumeroLaudo: true, proximoNumeroProjeto: true } });
  const num = { chamado: empresa.proximoNumeroChamado, os: empresa.proximoNumeroOS, laudo: empresa.proximoNumeroLaudo, projeto: empresa.proximoNumeroProjeto };

  const mesAtual = hojeIso(agora).slice(0, 7);
  const [a, m] = mesAtual.split("-").map(Number);
  // Três meses: dois fechados e o atual (histórico para as séries da diretoria).
  const meses = [2, 1, 0].map((k) => {
    const d = new Date(Date.UTC(a, m - 1 - k, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const fimDoMes = (mes: string) => new Date(Math.min(agora.getTime(), em(`${mes}-28`, "12:00").getTime() + 5 * DIA));
  for (const mes of meses) {
    if ((await prisma.metaIndicador.count({ where: { empresaId, mes, indicador: "OS_CONCLUIDAS" } })) > 0) continue;
    await gerarMes(mes, mes === mesAtual ? agora : fimDoMes(mes), mes === mesAtual);
    console.log(`Dados de operação de exemplo de ${mes} criados.`);
  }
  await carteiraProcessosEObras();
  await prisma.empresa.update({ where: { id: empresaId }, data: { proximoNumeroChamado: num.chamado, proximoNumeroOS: num.os, proximoNumeroLaudo: num.laudo, proximoNumeroProjeto: num.projeto } });

  async function gerarMes(mes: string, limite: Date, atual: boolean) {
    const sortear = sorteio(`${empresaId}-op-${mes}`);
    const entre = (x: number, y: number) => Math.round(x + sortear() * (y - x));
    const um = <T,>(xs: readonly T[]) => xs[Math.floor(sortear() * xs.length)];
    const { todos, ate } = diasUteis(mes, limite);
    // Cada mês tem seu ritmo (meses fechados não saem idênticos).
    const f = (ate.length / todos.length) * (0.88 + sortear() * 0.24);

    await prisma.metaIndicador.createMany({
      data: [...TECNICOS.map((t) => ({ empresaId, usuarioId: id(t)!, mes, indicador: "OS_CONCLUIDAS" as const, valor: META_OS })), { empresaId, usuarioId: engId!, mes, indicador: "LAUDOS" as const, valor: META_LAUDOS }],
      skipDuplicates: true,
    });
    if (!ate.length) return;

    const chamados: Prisma.ChamadoCreateManyInput[] = [];
    const ordens: Prisma.OrdemServicoCreateManyInput[] = [];
    const itens: Prisma.ItemOSCreateManyInput[] = [];
    const feitasPor: Record<string, number> = {};
    const concluidas: { id: string; tecnico: string; concluidaEm: Date; clienteId: string; imovelId?: string }[] = [];
    const plantao = servico("Atendimento de plantão (exemplo)");

    // Chamados do plantão (≈3 por dia útil), cada atendido vira uma OS concluída.
    for (const dia of ate) {
      const n = entre(2, 4);
      for (let k = 0; k < n; k++) {
        const c = um(clientes);
        const im = c.imoveis[0];
        const aberto = em(dia, hhmm(entre(7 * 60, 20 * 60)));
        if (aberto > limite) continue;
        const atd = sortear() < 0.65 ? atendentes[0] : atendentes[atendentes.length - 1];
        const lento = atd !== atendentes[0];
        const t = um(TECNICOS);
        const urgencia: Urgencia = um(["EMERGENCIA", "URGENTE", "URGENTE", "URGENTE", "AGENDAR", "CEMIG"] as const);
        const prazo = new Date(aberto.getTime() + empresa.minutosPromessaPlantao * MIN);
        const despacho = new Date(aberto.getTime() + entre(lento ? 3 : 1, lento ? 11 : 7) * MIN);
        const chegada = new Date(despacho.getTime() + (sortear() < PONTUAL[t] ? entre(10, empresa.minutosPromessaPlantao - 4) : entre(empresa.minutosPromessaPlantao + 3, empresa.minutosPromessaPlantao + 25)) * MIN);
        const cancelado = sortear() < 0.05;
        const resolvido = new Date(chegada.getTime() + entre(35, 110) * MIN);
        const chamadoId = novoId();
        // Nada acontece depois de "agora": quem ainda não chegou fica a caminho.
        const chegou = chegada <= limite;
        const osId = cancelado || !chegou || resolvido > limite ? null : novoId();
        chamados.push({
          id: chamadoId, empresaId, numero: num.chamado++, clienteId: c.id, imovelId: im?.id, nomeContato: c.nome.replace(" (exemplo)", ""),
          telefone: c.whatsapp ?? c.telefone ?? "31900000000", endereco: im ? `${im.logradouro}, ${im.numero}` : "Endereço de exemplo", bairro: im?.bairro,
          sintoma: um(SINTOMAS), urgencia, atendenteId: atd, abertoEm: aberto, prazoChegada: prazo,
          ...(cancelado
            ? { status: "CANCELADO" as const, canceladoEm: new Date(Math.min(aberto.getTime() + 6 * MIN, limite.getTime())), motivoCancelamento: "Cliente resolveu sem a visita (exemplo)" }
            : { status: osId ? ("RESOLVIDO" as const) : chegou ? ("NO_LOCAL" as const) : ("A_CAMINHO" as const), tecnicoId: id(t), despachadoEm: new Date(Math.min(despacho.getTime(), limite.getTime())), aCaminhoEm: new Date(Math.min(despacho.getTime() + 2 * MIN, limite.getTime())), chegadaEm: chegou ? chegada : null, resolvidoEm: osId ? resolvido : null, solucao: osId ? um(SOLUCOES) : null, osId }),
        });
        if (osId) {
          ordens.push({
            id: osId, empresaId, numero: num.os++, tipo: "ATENDIMENTO", titulo: `Chamado do plantão – ${c.nome.replace(" (exemplo)", "")} (exemplo)`, clienteId: c.id, imovelId: im?.id, tecnicoId: id(t),
            status: "CONCLUIDA", chamadoId, iniciadaEm: chegada, concluidaEm: resolvido, relatorio: "Atendimento de exemplo.", criadoPorId: atd, criadaEm: despacho,
            garantiaAte: new Date(resolvido.getTime() + 30 * DIA),
          });
          if (plantao) itens.push({ empresaId, osId, itemCatalogoId: plantao.id, descricao: plantao.nome, quantidade: 1, precoUnitCentavos: plantao.precoCentavos, custoUnitCentavos: plantao.custoCentavos });
          feitasPor[t] = (feitasPor[t] ?? 0) + 1;
          concluidas.push({ id: osId, tecnico: t, concluidaEm: resolvido, clienteId: c.id, imovelId: im?.id });
        }
      }
    }

    // OS agendadas: completam a produção de cada técnico conforme o fator.
    for (const t of TECNICOS) {
      const alvo = Math.max(0, Math.round(META_OS * f * FATOR[t]) - (feitasPor[t] ?? 0));
      for (let k = 0; k < alvo; k++) {
        const dia = ate[(k * 7 + TECNICOS.indexOf(t)) % ate.length];
        const modelo = um(AGENDADAS);
        const c = um(clientes);
        const im = c.imoveis[0];
        const agendada = em(dia, um(["08:00", "10:00", "13:30", "15:30"]));
        const inicio = new Date(agendada.getTime() + (sortear() < PONTUAL[t] ? entre(-10, 12) : entre(20, 55)) * MIN);
        const fim = new Date(inicio.getTime() + entre(60, 180) * MIN);
        if (fim > limite) continue;
        const osId = novoId();
        ordens.push({
          id: osId, empresaId, numero: num.os++, tipo: modelo.tipo, titulo: `${modelo.titulo} (exemplo)`, clienteId: c.id, imovelId: im?.id, tecnicoId: id(t),
          agendadaPara: agendada, duracaoMin: 120, status: "CONCLUIDA", iniciadaEm: inicio, concluidaEm: fim, relatorio: "Serviço de exemplo concluído.",
          criadoPorId: atendentes[0], criadaEm: new Date(agendada.getTime() - entre(1, 6) * DIA), garantiaAte: new Date(fim.getTime() + 90 * DIA),
        });
        const s = servico(modelo.servico);
        if (s && modelo.tipo !== "VISITA_TECNICA") itens.push({ empresaId, osId, itemCatalogoId: s.id, descricao: s.nome, quantidade: 1, precoUnitCentavos: s.precoCentavos, custoUnitCentavos: s.custoCentavos });
        concluidas.push({ id: osId, tecnico: t, concluidaEm: fim, clienteId: c.id, imovelId: im?.id });
      }
      // Agenda de hoje até o fim do mês: em qualquer dia da demonstração o técnico vê o que fazer.
      if (atual) {
        const hoje = hojeIso(limite);
        for (const dia of todos.filter((d) => d >= hoje)) {
          for (const [k, hora] of ["08:30", "10:30", "14:00", "16:00"].entries()) {
            const quando = em(dia, hora);
            if (quando < limite || (k + dia.length + TECNICOS.indexOf(t)) % 4 === 3) continue;
            const modelo = AGENDADAS[(k + TECNICOS.indexOf(t) + Number(dia.slice(8))) % AGENDADAS.length];
            const c = clientes[(k * 5 + TECNICOS.indexOf(t) * 3 + Number(dia.slice(8))) % clientes.length];
            ordens.push({ id: novoId(), empresaId, numero: num.os++, tipo: modelo.tipo, titulo: `${modelo.titulo} (exemplo)`, clienteId: c.id, imovelId: c.imoveis[0]?.id, tecnicoId: id(t), agendadaPara: quando, duracaoMin: 90, status: "AGENDADA", criadoPorId: atendentes[0] });
          }
        }
      }
    }

    // Retornos de garantia (retrabalho), dentro da janela de 30 dias.
    for (const o of concluidas) {
      if (sortear() >= RETRABALHO[o.tecnico]) continue;
      const criada = new Date(o.concluidaEm.getTime() + entre(2, 15) * DIA);
      if (criada > limite) continue;
      ordens.push({
        id: novoId(), empresaId, numero: num.os++, tipo: "RETORNO_GARANTIA", titulo: "Retorno de garantia (exemplo)", clienteId: o.clienteId, imovelId: o.imovelId,
        tecnicoId: id(o.tecnico), osOrigemId: o.id, status: criada.getTime() + DIA < limite.getTime() ? "CONCLUIDA" : "AGENDADA", criadaEm: criada,
        agendadaPara: new Date(criada.getTime() + DIA), iniciadaEm: new Date(criada.getTime() + DIA), concluidaEm: criada.getTime() + DIA < limite.getTime() ? new Date(criada.getTime() + DIA + 90 * MIN) : null,
        relatorio: "Retorno de exemplo.", criadoPorId: atendentes[0],
      });
    }

    await prisma.ordemServico.createMany({ data: ordens });
    await prisma.chamado.createMany({ data: chamados });
    await prisma.itemOS.createMany({ data: itens });

    // Laudos emitidos no mês (≈90% da meta), 70% com ART.
    const nLaudos = Math.round(META_LAUDOS * f * 0.9);
    const laudo = servico("Laudo de SPDA (exemplo)");
    for (let k = 0; k < nLaudos; k++) {
      const c = clientes[(k * 3 + mes.length) % clientes.length];
      const [tipo, nome] = TIPOS_LAUDO[k % TIPOS_LAUDO.length];
      const insp = em(ate[(k * 2) % ate.length], "09:00");
      const emitido = new Date(insp.getTime() + entre(1, 6) * DIA);
      if (emitido > limite) continue;
      const validoAte = new Date(emitido); validoAte.setFullYear(validoAte.getFullYear() + 1);
      let artId: string | undefined;
      if (sortear() < 0.7) {
        artId = (await prisma.art.create({ data: { empresaId, numero: `EX-${mes.replace("-", "")}-${String(k + 1).padStart(3, "0")}`, responsavelId: engId!, clienteId: c.id, descricao: `${nome} – ${c.nome}`, registradaEm: new Date(insp.getTime() - DIA), valorTaxaCentavos: 9_900 } })).id;
      }
      await prisma.laudo.create({ data: {
        empresaId, numero: num.laudo++, clienteId: c.id, imovelId: c.imoveis[0]?.id, tipo, titulo: `${nome} – ${c.nome}`, status: "EMITIDO", responsavelId: engId!,
        dataInspecao: insp, emitidoEm: emitido, validoAte, conclusao: sortear() < 0.75 ? "CONFORME" : "CONFORME_COM_RESSALVAS", parecer: "Laudo de exemplo.", valorCentavos: laudo?.precoCentavos ?? 220_000, artId,
      } });
    }
    if (atual) {
      for (const [k, dias] of [12, 3].entries()) {
        const c = clientes[(k + 7) % clientes.length];
        await prisma.laudo.create({ data: { empresaId, numero: num.laudo++, clienteId: c.id, tipo: "TERMOGRAFIA", titulo: `Termografia – ${c.nome}`, responsavelId: engId!, dataInspecao: new Date(limite.getTime() - dias * DIA), criadoEm: new Date(limite.getTime() - dias * DIA), valorCentavos: 180_000 } });
      }
    }
  }

  /** Carteira de vencimentos, processos nos órgãos e obras (uma vez). */
  async function carteiraProcessosEObras() {
    if (!(await prisma.laudo.findFirst({ where: { empresaId, titulo: { endsWith: "(renovação de exemplo)" } } }))) {
      // Vencimentos espalhados de -40 a +85 dias.
      for (const [k, dias] of [-40, -12, 6, 14, 22, 29, 37, 45, 58, 66, 74, 85].entries()) {
        const c = clientes[(k * 2 + 1) % clientes.length];
        const validoAte = new Date(agora.getTime() + dias * DIA);
        const emitido = new Date(validoAte); emitido.setFullYear(emitido.getFullYear() - 1);
        const [tipo, nome] = TIPOS_LAUDO[k % TIPOS_LAUDO.length];
        await prisma.laudo.create({ data: {
          empresaId, numero: num.laudo++, clienteId: c.id, imovelId: c.imoveis[0]?.id, tipo, titulo: `${nome} – ${c.nome} (renovação de exemplo)`, status: "EMITIDO", responsavelId: engId!,
          dataInspecao: new Date(emitido.getTime() - 3 * DIA), emitidoEm: emitido, validoAte, conclusao: "CONFORME", parecer: "Laudo de exemplo.", valorCentavos: [220_000, 180_000, 150_000, 120_000, 160_000][k % 5],
        } });
      }
    }
    if (!(await prisma.processoOrgao.findFirst({ where: { empresaId, protocolo: { startsWith: "EX-2" } } }))) {
      const p: { orgao: "CEMIG" | "PREFEITURA" | "BOMBEIROS"; tipo: string; status: "ABERTO" | "EM_ANALISE" | "EXIGENCIA" | "APROVADO"; aberto: number; prazo: number | null; exigencia?: boolean; encerrado?: number }[] = [
        { orgao: "CEMIG", tipo: "Microgeração distribuída (exemplo)", status: "EM_ANALISE", aberto: 20, prazo: 10 },
        { orgao: "CEMIG", tipo: "Aumento de carga (exemplo)", status: "EM_ANALISE", aberto: 38, prazo: -8 },
        { orgao: "CEMIG", tipo: "Ligação nova (exemplo)", status: "EXIGENCIA", aberto: 25, prazo: 5, exigencia: true },
        { orgao: "PREFEITURA", tipo: "Alvará de obra (exemplo)", status: "ABERTO", aberto: 6, prazo: 24 },
        { orgao: "BOMBEIROS", tipo: "AVCB (exemplo)", status: "EM_ANALISE", aberto: 15, prazo: 15 },
        { orgao: "CEMIG", tipo: "Microgeração distribuída (exemplo)", status: "APROVADO", aberto: 70, prazo: null, encerrado: 35 },
        { orgao: "CEMIG", tipo: "Microgeração distribuída (exemplo)", status: "APROVADO", aberto: 95, prazo: null, encerrado: 60, exigencia: true },
        { orgao: "PREFEITURA", tipo: "Alvará de obra (exemplo)", status: "APROVADO", aberto: 50, prazo: null, encerrado: 20 },
      ];
      for (const [k, x] of p.entries()) {
        const c = clientes[(k * 4 + 2) % clientes.length];
        const aberto = new Date(agora.getTime() - x.aberto * DIA);
        const eventos: Prisma.EventoProcessoCreateWithoutProcessoInput[] = [{ empresaId, status: "ABERTO", detalhe: "Protocolo registrado (exemplo)", em: aberto, usuarioId: engId! }];
        if (x.status !== "ABERTO") eventos.push({ empresaId, status: "EM_ANALISE", detalhe: "Em análise no órgão (exemplo)", em: new Date(aberto.getTime() + 3 * DIA), usuarioId: engId! });
        if (x.exigencia) eventos.push({ empresaId, status: "EXIGENCIA", detalhe: "Órgão pediu documento complementar (exemplo)", em: new Date(aberto.getTime() + 10 * DIA), usuarioId: engId! });
        if (x.exigencia && x.status === "APROVADO") eventos.push({ empresaId, status: "EM_ANALISE", detalhe: "Documento reenviado (exemplo)", em: new Date(aberto.getTime() + 16 * DIA), usuarioId: engId! });
        if (x.encerrado) eventos.push({ empresaId, status: "APROVADO", detalhe: "Aprovado (exemplo)", em: new Date(agora.getTime() - x.encerrado * DIA), usuarioId: engId! });
        await prisma.processoOrgao.create({ data: {
          empresaId, clienteId: c.id, orgao: x.orgao, tipo: x.tipo, protocolo: `EX-2${String(k + 1).padStart(3, "0")}`, status: x.status, abertoEm: aberto,
          prazoResposta: x.prazo == null ? null : new Date(agora.getTime() + x.prazo * DIA), encerradoEm: x.encerrado ? new Date(agora.getTime() - x.encerrado * DIA) : null,
          criadoPor: engId!, eventos: { create: eventos },
        } });
      }
    }
    if ((await prisma.projeto.count({ where: { empresaId } })) < 3) {
      const solar = await prisma.linhaServico.findFirst({ where: { empresaId, tipo: "ENERGIA_SOLAR" }, include: { etapas: { orderBy: { ordem: "asc" } } } });
      if (!solar?.etapas.length) return;
      for (const [k, x] of [{ titulo: "Solar 8,4 kWp (exemplo)", valor: 3_690_000, feitas: 3, prev: 25 }, { titulo: "Solar 12 kWp (exemplo)", valor: 5_150_000, feitas: 5, prev: -6 }, { titulo: "Solar 4,2 kWp (exemplo)", valor: 1_980_000, feitas: 1, prev: 48 }].entries()) {
        const c = clientes[(k * 5 + 3) % clientes.length];
        const ini = agora.getTime() - (20 + x.feitas * 6) * DIA;
        await prisma.projeto.create({ data: {
          empresaId, numero: num.projeto++, clienteId: c.id, imovelId: c.imoveis[0]?.id, linhaId: solar.id, titulo: x.titulo, valorCentavos: x.valor, responsavelId: engId!,
          previsaoEntrega: new Date(agora.getTime() + x.prev * DIA),
          etapas: { create: solar.etapas.map((e, i) => ({ empresaId, nome: e.nome, ordem: i, iniciadaEm: i <= x.feitas ? new Date(ini + i * 6 * DIA) : null, concluidaEm: i < x.feitas ? new Date(ini + (i * 6 + 5) * DIA) : null })) },
        } });
      }
    }
  }
}
