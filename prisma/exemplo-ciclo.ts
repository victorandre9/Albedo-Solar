/**
 * Ciclo de vida dos dados de EXEMPLO. Roda a cada deploy, depois dos outros blocos de exemplo,
 * e mantém a demonstração coerente com o passar do tempo:
 * - proposta sem resposta além da validade sai de "enviada" (recusada ou expirada);
 * - venda aprovada vira execução: solar vira obra com instalação; o resto vira OS; ao concluir,
 *   entra na receita e libera a comissão de conclusão;
 * - venda com mais de uma semana teve o pagamento recebido;
 * - visita e OS agendadas que já passaram aconteceram (ou foram canceladas).
 * Só mexe em registros de exemplo e é idempotente.
 */
import { prisma } from "@/lib/db";

const DIA = 86_400_000;
const HORA = 3_600_000;

export async function cicloDeExemplo(empresaId: string, dominio: string, agora = new Date()) {
  const donoId = (await prisma.usuario.findFirst({ where: { empresaId, perfis: { has: "DONO" } }, select: { id: true } }))?.id;
  const tecnicos = (await prisma.usuario.findMany({ where: { empresaId, ativo: true, perfis: { has: "TECNICO" }, email: { endsWith: `@${dominio}` } }, select: { id: true }, orderBy: { email: "asc" } })).map((t) => t.id);
  if (!donoId || !tecnicos.length) return;
  const exemplo = { empresaId, titulo: { endsWith: "(exemplo)" } };

  // 0) Propostas solares de exemplo ganham a potência do sistema (estimada pelo valor: ~R$ 3.500 por kWp).
  const semKwp = await prisma.opcaoOrcamento.findMany({
    where: { empresaId, potenciaKwp: null, orcamento: { ...exemplo, linha: { tipo: "ENERGIA_SOLAR" } } },
    select: { id: true, itens: { select: { quantidade: true, precoUnitCentavos: true } } },
  });
  for (const op of semKwp) {
    const total = op.itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0);
    if (total > 0) await prisma.opcaoOrcamento.update({ where: { id: op.id }, data: { potenciaKwp: Math.max(1, Math.round(total / 350_000 * 10) / 10) } });
  }

  // 1) Propostas paradas: passou de 10 dias sem resposta, sai de "enviada".
  const paradas = await prisma.orcamento.findMany({ where: { ...exemplo, status: "ENVIADO", enviadoEm: { lt: new Date(agora.getTime() - 10 * DIA) } }, select: { id: true, numero: true, enviadoEm: true, validadeDias: true } });
  for (const o of paradas) {
    const quando = new Date(Math.min(o.enviadoEm!.getTime() + o.validadeDias * DIA, agora.getTime() - HORA));
    if (o.numero % 20 < 11) {
      await prisma.orcamento.update({ where: { id: o.id }, data: { status: "RECUSADO", recusadoEm: quando, motivo: o.numero % 2 ? "Sem retorno do cliente" : "Adiou a obra", proximoContatoEm: null } });
    } else {
      await prisma.orcamento.update({ where: { id: o.id }, data: { status: "CANCELADO", canceladoEm: quando, motivo: "Proposta expirada (exemplo)", proximoContatoEm: null } });
    }
  }
  // As que seguem abertas têm o próximo contato marcado para os próximos dias.
  const abertas = await prisma.orcamento.findMany({ where: { ...exemplo, status: "ENVIADO", proximoContatoEm: { lt: new Date(agora.getTime() - DIA) } }, select: { id: true, numero: true } });
  for (const o of abertas) await prisma.orcamento.update({ where: { id: o.id }, data: { proximoContatoEm: new Date(agora.getTime() + (1 + (o.numero % 3)) * DIA) } });

  // 2) Pagamento recebido das vendas com mais de uma semana (libera a parcela de pagamento).
  const semPagamento = await prisma.orcamento.findMany({ where: { ...exemplo, status: "APROVADO", pagamentoEm: null, aprovadoEm: { lt: new Date(agora.getTime() - 7 * DIA) } }, select: { id: true, aprovadoEm: true } });
  for (const o of semPagamento) {
    const pago = new Date(o.aprovadoEm!.getTime() + 5 * DIA);
    await prisma.$transaction([
      prisma.orcamento.update({ where: { id: o.id }, data: { pagamentoEm: pago } }),
      prisma.comissaoParcela.updateMany({ where: { orcamentoId: o.id, marco: "PAGAMENTO", status: "PREVISTA" }, data: { status: "LIBERADA", liberadaEm: pago } }),
    ]);
  }

  // 3) Venda aprovada vira execução.
  const empresa = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { proximoNumeroOS: true, proximoNumeroProjeto: true } });
  const num = { os: empresa.proximoNumeroOS, projeto: empresa.proximoNumeroProjeto };
  const linhas = await prisma.linhaServico.findMany({ where: { empresaId }, include: { etapas: { orderBy: { ordem: "asc" } } } });
  const jaProjeto = (await prisma.projeto.findMany({ where: { empresaId, orcamentoId: { not: null } }, select: { orcamentoId: true } })).map((p) => p.orcamentoId!);
  const jaOS = (await prisma.ordemServico.findMany({ where: { empresaId, orcamentoId: { not: null } }, select: { orcamentoId: true } })).map((o) => o.orcamentoId!);
  const vendas = await prisma.orcamento.findMany({
    where: { ...exemplo, status: "APROVADO", aprovadoEm: { not: null }, id: { notIn: [...new Set([...jaProjeto, ...jaOS])] } },
    select: { id: true, numero: true, titulo: true, clienteId: true, imovelId: true, linhaId: true, aprovadoEm: true, opcaoAprovadaId: true, opcoes: { select: { id: true, itens: { select: { descricao: true, quantidade: true, precoUnitCentavos: true, custoUnitCentavos: true } } } } },
    orderBy: { numero: "asc" },
  });
  const concluir = async (orcamentoId: string, quando: Date) => {
    await prisma.$transaction([
      prisma.orcamento.update({ where: { id: orcamentoId }, data: { concluidoEm: quando } }),
      prisma.comissaoParcela.updateMany({ where: { orcamentoId, marco: "CONCLUSAO", status: "PREVISTA" }, data: { status: "LIBERADA", liberadaEm: quando } }),
    ]);
  };
  for (const v of vendas) {
    const itens = v.opcoes.find((o) => o.id === v.opcaoAprovadaId)?.itens ?? [];
    const valor = Math.round(itens.reduce((s, i) => s + i.quantidade * i.precoUnitCentavos, 0));
    const custo = Math.round(itens.reduce((s, i) => s + i.quantidade * i.custoUnitCentavos, 0));
    const linha = linhas.find((l) => l.id === v.linhaId);
    const tecnicoId = tecnicos[v.numero % tecnicos.length];
    const aprovado = v.aprovadoEm!;
    const titulo = v.titulo.replace(" (exemplo)", "");

    if (linha?.tipo === "ENERGIA_SOLAR") {
      // Obra solar: 12 a 25 dias da aprovação à entrega (projeto, homologação, instalação).
      const entrega = new Date(aprovado.getTime() + (12 + (v.numero % 14)) * DIA);
      const pronta = entrega <= agora;
      const etapas = linha.etapas;
      const passo = (entrega.getTime() - aprovado.getTime()) / Math.max(1, etapas.length);
      const projeto = await prisma.projeto.create({ data: {
        empresaId, numero: num.projeto++, clienteId: v.clienteId, imovelId: v.imovelId, linhaId: linha.id, orcamentoId: v.id, titulo: `${titulo} (exemplo)`, valorCentavos: valor,
        status: pronta ? "CONCLUIDO" : "ATIVO", concluidoEm: pronta ? entrega : null, previsaoEntrega: new Date(aprovado.getTime() + 30 * DIA), criadoEm: aprovado, responsavelId: donoId,
        etapas: { create: etapas.map((e, i) => {
          const ini = new Date(aprovado.getTime() + i * passo);
          const fim = new Date(aprovado.getTime() + (i + 1) * passo);
          return { empresaId, nome: e.nome, ordem: i, iniciadaEm: ini <= agora ? ini : null, concluidaEm: fim <= agora ? fim : null };
        }) },
      } });
      const instalacao = new Date(entrega.getTime() - DIA);
      const feita = instalacao <= agora;
      await prisma.ordemServico.create({ data: {
        empresaId, numero: num.os++, tipo: "INSTALACAO", titulo: `Instalação – ${titulo} (exemplo)`, clienteId: v.clienteId, imovelId: v.imovelId, linhaId: linha.id, projetoId: projeto.id, orcamentoId: v.id,
        tecnicoId, status: feita ? "CONCLUIDA" : "AGENDADA", duracaoMin: 960, agendadaPara: new Date(instalacao.getTime() - 16 * HORA),
        iniciadaEm: feita ? new Date(instalacao.getTime() - 16 * HORA) : null, concluidaEm: feita ? instalacao : null, criadoPorId: donoId, criadaEm: aprovado,
        garantiaAte: feita ? new Date(instalacao.getTime() + 365 * DIA) : null,
        itens: { create: [{ empresaId, descricao: "Kit fotovoltaico e estrutura (exemplo)", quantidade: 1, precoUnitCentavos: 0, custoUnitCentavos: custo }] },
      } });
      if (pronta) await concluir(v.id, entrega);
    } else {
      // Serviço: 3 a 10 dias da aprovação à execução; a OS leva os itens vendidos (preço e custo).
      const dia = new Date(aprovado.getTime() + (3 + (v.numero % 8)) * DIA);
      const feita = dia.getTime() + 4 * HORA <= agora.getTime();
      await prisma.ordemServico.create({ data: {
        empresaId, numero: num.os++, tipo: linha?.tipo === "LAUDO_TECNICO" ? "ATENDIMENTO" : "INSTALACAO", titulo: `${titulo} (exemplo)`, clienteId: v.clienteId, imovelId: v.imovelId, linhaId: v.linhaId, orcamentoId: v.id,
        tecnicoId, status: feita ? "CONCLUIDA" : "AGENDADA", duracaoMin: 240, agendadaPara: dia, iniciadaEm: feita ? dia : null, concluidaEm: feita ? new Date(dia.getTime() + 4 * HORA) : null,
        criadoPorId: donoId, criadaEm: aprovado, garantiaAte: feita ? new Date(dia.getTime() + 90 * DIA) : null,
        itens: { create: itens.map((i) => ({ empresaId, descricao: i.descricao, quantidade: i.quantidade, precoUnitCentavos: i.precoUnitCentavos, custoUnitCentavos: i.custoUnitCentavos })) },
      } });
      if (feita) await concluir(v.id, new Date(dia.getTime() + 4 * HORA));
    }
  }

  // 4) Obras e OS de venda que estavam agendadas e já passaram: aconteceram.
  const obras = await prisma.projeto.findMany({ where: { empresaId, status: "ATIVO", orcamentoId: { not: null }, titulo: { endsWith: "(exemplo)" } }, select: { id: true, orcamentoId: true, criadoEm: true } });
  for (const p of obras) {
    const os = await prisma.ordemServico.findFirst({ where: { empresaId, projetoId: p.id, tipo: "INSTALACAO", status: "AGENDADA" }, select: { id: true, agendadaPara: true } });
    if (!os?.agendadaPara) continue;
    const entrega = new Date(os.agendadaPara.getTime() + 16 * HORA + DIA);
    if (entrega > agora) continue;
    await prisma.ordemServico.update({ where: { id: os.id }, data: { status: "CONCLUIDA", iniciadaEm: os.agendadaPara, concluidaEm: new Date(os.agendadaPara.getTime() + 16 * HORA), garantiaAte: new Date(entrega.getTime() + 365 * DIA) } });
    await prisma.etapaProjeto.updateMany({ where: { projetoId: p.id, concluidaEm: null }, data: { concluidaEm: entrega } });
    await prisma.etapaProjeto.updateMany({ where: { projetoId: p.id, iniciadaEm: null }, data: { iniciadaEm: p.criadoEm } });
    await prisma.projeto.update({ where: { id: p.id }, data: { status: "CONCLUIDO", concluidoEm: entrega } });
    if (p.orcamentoId) await concluir(p.orcamentoId, entrega);
  }

  // 5) Agendados de exemplo que ficaram no passado: OS feitas (95%) e visitas feitas (80%).
  const osVelhas = await prisma.ordemServico.findMany({ where: { empresaId, status: "AGENDADA", projetoId: null, titulo: { endsWith: "(exemplo)" }, agendadaPara: { lt: new Date(agora.getTime() - 6 * HORA) } }, select: { id: true, numero: true, agendadaPara: true, duracaoMin: true, orcamentoId: true } });
  for (const o of osVelhas) {
    if (o.numero % 20 === 7) {
      await prisma.ordemServico.update({ where: { id: o.id }, data: { status: "CANCELADA" } });
      continue;
    }
    const fim = new Date(o.agendadaPara!.getTime() + (o.duracaoMin || 60) * 60_000);
    await prisma.ordemServico.update({ where: { id: o.id }, data: { status: "CONCLUIDA", iniciadaEm: new Date(o.agendadaPara!.getTime() + (o.numero % 4) * 5 * 60_000), concluidaEm: fim, garantiaAte: new Date(fim.getTime() + 90 * DIA) } });
    if (o.orcamentoId) await concluir(o.orcamentoId, fim);
  }
  const visitas = await prisma.visita.findMany({ where: { empresaId, status: "AGENDADA", objetivo: { endsWith: "(exemplo)" }, agendadaPara: { lt: new Date(agora.getTime() - 6 * HORA) } }, select: { id: true, agendadaPara: true } });
  for (const [k, v] of visitas.entries()) {
    if (k % 5 === 4) await prisma.visita.update({ where: { id: v.id }, data: { status: "CANCELADA" } });
    else await prisma.visita.update({ where: { id: v.id }, data: { status: "FEITA", checkinEm: v.agendadaPara, checkoutEm: new Date(v.agendadaPara.getTime() + HORA), resultado: "Visita realizada (exemplo)" } });
  }

  await prisma.empresa.update({ where: { id: empresaId }, data: { proximoNumeroOS: num.os, proximoNumeroProjeto: num.projeto } });
  if (vendas.length || paradas.length) console.log(`Ciclo de exemplo: ${vendas.length} venda(s) em execução, ${paradas.length} proposta(s) parada(s) resolvida(s).`);
}
