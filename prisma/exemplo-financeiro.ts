/**
 * Dados financeiros de EXEMPLO (gerenciais, sem nada fiscal): custo da hora dos técnicos,
 * contratos de manutenção, despesas fixas e recebimentos avulsos (pagos, a vencer e vencidos),
 * abastecimentos da frota e obras concluídas com o custo das OS da obra.
 * Idempotente: cada bloco só roda se ainda não existir.
 */
import { prisma } from "@/lib/db";
import { hojeIso } from "@/lib/datas";
import type { Prisma } from "@/generated/prisma/client";

const DIA = 86_400_000;
const REF = "EX-FIN";
const em = (dia: string, hora = "12:00") => new Date(`${dia}T${hora}:00-03:00`);

const FIXAS = [
  { categoria: "Aluguel e escritório", descricao: "Aluguel do galpão", valor: 350_000, dia: 10 },
  { categoria: "Pessoal administrativo", descricao: "Folha do escritório", valor: 1_680_000, dia: 5 },
  { categoria: "Marketing", descricao: "Anúncios e redes sociais", valor: 240_000, dia: 15 },
  { categoria: "Sistemas e telefonia", descricao: "Internet, telefonia e sistemas", valor: 89_000, dia: 12 },
  { categoria: "Serviços de terceiros", descricao: "Honorários do contador", valor: 120_000, dia: 20 },
  { categoria: "Utilidades", descricao: "Energia e água do galpão", valor: 64_000, dia: 18 },
];
const AVULSOS = [
  { descricao: "Adequação elétrica – Hotel Central", valor: 480_000 },
  { descricao: "Troca de quadro – Academia Força", valor: 365_000 },
  { descricao: "Iluminação de fachada – Restaurante Sabor", valor: 212_000 },
  { descricao: "Revisão de circuitos – Clínica Vida", valor: 298_000 },
];

function mesDe(base: Date, desloc: number) {
  const [a, m] = hojeIso(base).slice(0, 7).split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + desloc, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function financeiroDeExemplo(empresaId: string, dominio: string, agora = new Date()) {
  const donoId = (await prisma.usuario.findFirst({ where: { empresaId, perfis: { has: "DONO" } }, select: { id: true } }))?.id;
  const finId = (await prisma.usuario.findFirst({ where: { empresaId, email: `financeiro@${dominio}` }, select: { id: true } }))?.id ?? donoId;
  const clientes = await prisma.cliente.findMany({ where: { empresaId, nome: { endsWith: "(exemplo)" } }, select: { id: true, nome: true, imoveis: { select: { id: true }, take: 1 } }, orderBy: { criadoEm: "asc" } });
  const tecnicos = await prisma.usuario.findMany({ where: { empresaId, perfis: { has: "TECNICO" }, email: { endsWith: `@${dominio}` } }, select: { id: true, custoHoraCentavos: true } });
  if (!donoId || !finId || clientes.length < 5 || !tecnicos.length) return;
  const empresa = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { proximoNumeroContrato: true, proximoNumeroProjeto: true, proximoNumeroOS: true } });
  const num = { contrato: empresa.proximoNumeroContrato, projeto: empresa.proximoNumeroProjeto, os: empresa.proximoNumeroOS };

  // Custo da hora (mão de obra das OS entra no custo e na margem).
  await prisma.usuario.updateMany({ where: { id: { in: tecnicos.filter((t) => !t.custoHoraCentavos).map((t) => t.id) } }, data: { custoHoraCentavos: 4_800 } });

  // Contratos de manutenção (receita recorrente).
  if ((await prisma.contrato.count({ where: { empresaId } })) < 4) {
    const linha = await prisma.linhaServico.findFirst({ where: { empresaId, tipo: "COMERCIAL" }, select: { id: true } });
    const novos = [
      { cliente: "Condomínio Jardins", titulo: "Manutenção do condomínio (exemplo)", valor: 180_000, meses: 6 },
      { cliente: "Clínica Vida", titulo: "Manutenção da clínica (exemplo)", valor: 120_000, meses: 4 },
      { cliente: "Galpão Logística BH", titulo: "Manutenção do galpão (exemplo)", valor: 240_000, meses: 8 },
      { cliente: "Academia Força", titulo: "Manutenção da academia (exemplo)", valor: 95_000, meses: 3 },
      { cliente: "Hotel Central", titulo: "Manutenção do hotel (exemplo)", valor: 210_000, meses: 5 },
    ];
    for (const [k, x] of novos.entries()) {
      // O contrato é do cliente certo (condomínio no condomínio, hotel no hotel).
      const cl = clientes.find((c) => c.nome.startsWith(x.cliente)) ?? clientes[k % clientes.length];
      const inicio = new Date(agora.getTime() - x.meses * 30 * DIA);
      const proxima = new Date(agora.getTime() + (4 + k * 5) * DIA);
      await prisma.contrato.create({ data: {
        empresaId, numero: num.contrato++, clienteId: cl.id, imovelId: cl.imoveis[0]?.id, linhaId: linha?.id, titulo: x.titulo,
        escopo: "Revisão do quadro geral, reaperto, termografia e iluminação de emergência (exemplo).", valorMensalCentavos: x.valor,
        inicio, proximaVisita: proxima, diaVisita: Number(hojeIso(proxima).slice(8)), tecnicoId: tecnicos[k % tecnicos.length].id, criadoPorId: donoId,
      } });
    }
  }

  // Despesas fixas e recebimentos avulsos: 2 meses fechados, o atual e 2 à frente.
  // Roda a cada deploy: cria só o que falta em cada mês (meses novos também ganham as contas fixas).
  {
    const dados: Prisma.LancamentoCreateManyInput[] = [];
    // Lançamentos de exemplo anteriores (ex.: aluguel do mês) não se repetem.
    const ja = await prisma.lancamento.findMany({ where: { empresaId, canceladoEm: null }, select: { descricao: true, competencia: true } });
    const existe = (descricao: string, mes: string) => ja.some((l) => l.descricao === descricao && hojeIso(l.competencia).slice(0, 7) === mes);
    for (const desloc of [-2, -1, 0, 1, 2]) {
      const mes = mesDe(agora, desloc);
      for (const f of FIXAS) {
        if (existe(`${f.descricao} (exemplo)`, mes)) continue;
        const venc = em(`${mes}-${String(f.dia).padStart(2, "0")}`);
        // No mês atual, uma conta fica atrasada (para o alerta de vencidas).
        const pago = venc <= agora && !(desloc === 0 && f.categoria === "Marketing");
        // Competência no dia da conta: a margem do mês corrente não fica negativa só porque as fixas entram no dia 1.
        dados.push({ empresaId, tipo: "DESPESA", categoria: f.categoria, descricao: `${f.descricao} (exemplo)`, valorCentavos: f.valor, competencia: venc, vencimento: venc, pagoEm: pago ? venc : null, criadoPorId: finId, referencia: REF });
      }
      if (desloc > 0) continue;
      for (let k = 0; k < 3; k++) {
        // Serviço avulso escolhido pelo mês (não pela distância até hoje), para não duplicar em deploys seguintes.
        const a = AVULSOS[(k + Number(mes.slice(5, 7))) % AVULSOS.length];
        if (existe(`${a.descricao} (exemplo)`, mes)) continue;
        const dia = String(5 + k * 8).padStart(2, "0");
        const comp = em(`${mes}-${dia}`);
        if (comp > agora) continue;
        const venc = new Date(comp.getTime() + 15 * DIA);
        // Do mês anterior, um recebimento ficou em atraso; no atual, os que já venceram também.
        const pago = venc <= agora && !(desloc === -1 && k === 1);
        dados.push({ empresaId, tipo: "RECEITA", categoria: "Serviços avulsos", descricao: `${a.descricao} (exemplo)`, valorCentavos: a.valor, competencia: comp, vencimento: venc, pagoEm: pago ? venc : null, criadoPorId: finId, referencia: REF });
      }
    }
    // Contas de exemplo vencidas há mais de 25 dias já foram baixadas (só as recentes ficam em atraso).
    await prisma.lancamento.updateMany({ where: { empresaId, referencia: REF, pagoEm: null, canceladoEm: null, vencimento: { lt: new Date(agora.getTime() - 25 * DIA) } }, data: { pagoEm: new Date(agora.getTime() - 20 * DIA) } });
    if (dados.length) {
      await prisma.lancamento.createMany({ data: dados });
      console.log(`${dados.length} lançamento(s) financeiro(s) de exemplo criado(s).`);
    }
  }

  // Carteira em atraso de exemplo: uma conta em cada faixa (1-30, 31-60, 61-90, 90+) para a tela de inadimplência.
  // A idade é mantida a cada deploy; conta baixada pelo usuário fica como está.
  {
    const ATRASOS = [
      { cliente: "Academia Força", descricao: "Parcela da troca de quadro – Academia Força (exemplo)", valor: 182_500, dias: 12 },
      { cliente: "Restaurante Sabor", descricao: "Iluminação de fachada – Restaurante Sabor (exemplo)", valor: 212_000, dias: 47 },
      { cliente: "Clínica Vida", descricao: "Laudo de SPDA – Clínica Vida (exemplo)", valor: 95_000, dias: 75 },
      { cliente: "Galpão Logística BH", descricao: "Adequação NR-10 – Galpão Logística BH (exemplo)", valor: 410_000, dias: 128 },
    ];
    for (const x of ATRASOS) {
      const venc = new Date(agora.getTime() - x.dias * DIA);
      const clienteId = clientes.find((c) => c.nome.startsWith(x.cliente))?.id ?? null;
      const atual = await prisma.lancamento.findFirst({ where: { empresaId, referencia: "EX-INAD", descricao: x.descricao }, select: { id: true, pagoEm: true, canceladoEm: true } });
      if (!atual) await prisma.lancamento.create({ data: { empresaId, tipo: "RECEITA", categoria: "Serviços avulsos", descricao: x.descricao, valorCentavos: x.valor, competencia: venc, vencimento: venc, clienteId, criadoPorId: finId, referencia: "EX-INAD" } });
      else if (!atual.pagoEm && !atual.canceladoEm) await prisma.lancamento.update({ where: { id: atual.id }, data: { competencia: venc, vencimento: venc } });
    }
  }

  // Abastecimentos da frota (custo por km).
  // Histórico semanal de 3 meses; semanas que já têm abastecimento do veículo ficam como estão.
  {
    const ja = await prisma.abastecimento.findMany({ where: { empresaId }, select: { veiculoId: true, em: true } });
    const veiculos = await prisma.veiculo.findMany({ where: { empresaId }, select: { id: true, kmAtual: true } });
    const dados: Prisma.AbastecimentoCreateManyInput[] = [];
    for (const [v, ve] of veiculos.entries()) {
      let km = ve.kmAtual - 12 * (v ? 520 : 430);
      for (let s = 12; s >= 1; s--) {
        km += v ? 520 : 430;
        const litros = v ? 52 : 38;
        const quando = new Date(agora.getTime() - s * 7 * DIA);
        if (ja.some((a) => a.veiculoId === ve.id && Math.abs(a.em.getTime() - quando.getTime()) < 3.5 * DIA)) continue;
        dados.push({ empresaId, veiculoId: ve.id, tecnicoId: tecnicos[v % tecnicos.length].id, km, litros: litros + (s % 3) * 4, valorCentavos: Math.round((litros + (s % 3) * 4) * 619), em: quando });
      }
    }
    await prisma.abastecimento.createMany({ data: dados });
  }

  // Obras concluídas com o custo das OS da obra (margem real por obra).
  if ((await prisma.projeto.count({ where: { empresaId, status: "CONCLUIDO" } })) === 0) {
    const solar = await prisma.linhaServico.findFirst({ where: { empresaId, tipo: "ENERGIA_SOLAR" }, include: { etapas: { orderBy: { ordem: "asc" } } } });
    const painel = await prisma.itemCatalogo.findFirst({ where: { empresaId, codigo: "EX-CB6" }, select: { id: true } });
    if (solar?.etapas.length) {
      for (const [k, x] of [{ titulo: "Solar 7,2 kWp (exemplo)", valor: 3_150_000, kit: 1_780_000, dias: 40 }, { titulo: "Solar 5,4 kWp (exemplo)", valor: 2_480_000, kit: 1_390_000, dias: 12 }].entries()) {
        const cl = clientes[(k * 7 + 4) % clientes.length];
        const fim = new Date(agora.getTime() - x.dias * DIA);
        const ini = new Date(fim.getTime() - 35 * DIA);
        const passo = (35 * DIA) / solar.etapas.length;
        const proj = await prisma.projeto.create({ data: {
          empresaId, numero: num.projeto++, clienteId: cl.id, imovelId: cl.imoveis[0]?.id, linhaId: solar.id, titulo: x.titulo, valorCentavos: x.valor,
          status: "CONCLUIDO", concluidoEm: fim, previsaoEntrega: fim, criadoEm: ini,
          etapas: { create: solar.etapas.map((e, i) => ({ empresaId, nome: e.nome, ordem: i, iniciadaEm: new Date(ini.getTime() + i * passo), concluidaEm: new Date(ini.getTime() + (i + 1) * passo) })) },
        } });
        for (const [j, dia] of [8, 2].entries()) {
          const conclusao = new Date(fim.getTime() - dia * DIA);
          await prisma.ordemServico.create({ data: {
            empresaId, numero: num.os++, tipo: "INSTALACAO", titulo: j === 0 ? "Montagem dos módulos (exemplo)" : "Ligação do inversor e testes (exemplo)", clienteId: cl.id, imovelId: cl.imoveis[0]?.id,
            linhaId: solar.id, projetoId: proj.id, tecnicoId: tecnicos[(k + j) % tecnicos.length].id, status: "CONCLUIDA", duracaoMin: 480,
            agendadaPara: new Date(conclusao.getTime() - 8 * 3_600_000), iniciadaEm: new Date(conclusao.getTime() - 8 * 3_600_000), concluidaEm: conclusao, criadoPorId: donoId,
            itens: { create: j === 0
              ? [{ empresaId, descricao: "Kit fotovoltaico (exemplo)", quantidade: 1, precoUnitCentavos: 0, custoUnitCentavos: x.kit }]
              : [{ empresaId, itemCatalogoId: painel?.id, descricao: "Cabo flexível 6 mm² (exemplo)", quantidade: 40, precoUnitCentavos: 0, custoUnitCentavos: 450 }] },
          } });
        }
      }
    }
  }

  // Metas gerais da diretoria (receita, margem e tetos), mês a mês.
  // Cria o que falta nos 3 últimos meses; troca só valores que ainda são o padrão antigo do exemplo
  // (meta mexida pela diretoria fica como está).
  const metas = { RECEITA: 50_000_000, MARGEM: 35, RECORRENTE: 1_000_000, DESPESAS: 33_000_000, DESPERDICIO: 200_000, RETRABALHO: 5, COMBUSTIVEL: 280_000 } as const;
  const antigas: Partial<Record<keyof typeof metas, number>> = { RECEITA: 12_000_000, DESPESAS: 7_500_000, COMBUSTIVEL: 250_000 };
  const mesesMeta = [-2, -1, 0].map((d) => mesDe(agora, d));
  const comMeta = new Set((await prisma.metaEmpresa.findMany({ where: { empresaId, mes: { in: mesesMeta } }, select: { mes: true }, distinct: ["mes"] })).map((m) => m.mes));
  await prisma.metaEmpresa.createMany({
    data: mesesMeta.filter((m) => !comMeta.has(m)).flatMap((mes) => Object.entries(metas).map(([indicador, valor]) => ({ empresaId, mes, indicador: indicador as keyof typeof metas, valor }))),
  });
  for (const [indicador, velho] of Object.entries(antigas)) {
    await prisma.metaEmpresa.updateMany({ where: { empresaId, mes: { in: mesesMeta }, indicador: indicador as keyof typeof metas, valor: velho }, data: { valor: metas[indicador as keyof typeof metas] } });
  }

  // Desperdício de exemplo: avarias e multas da frota, perdas de estoque e ferramenta extraviada.
  if (!(await prisma.manutencaoVeiculo.findFirst({ where: { empresaId, descricao: { endsWith: "(exemplo de desperdício)" } } }))) {
    const veiculos = await prisma.veiculo.findMany({ where: { empresaId }, select: { id: true, kmAtual: true }, orderBy: { placa: "asc" } });
    const disj = await prisma.itemCatalogo.findFirst({ where: { empresaId, codigo: "EX-DJ40" }, select: { id: true, custoCentavos: true } });
    const almox = await prisma.localEstoque.findFirst({ where: { empresaId, tipo: "ALMOXARIFADO" }, select: { id: true } });
    const ocorrencias = [
      { d: -2, dia: 9, tipo: "AVARIA" as const, descricao: "Para-choque amassado em manobra", valor: 68_000 },
      { d: -2, dia: 21, tipo: "MULTA" as const, descricao: "Multa por excesso de velocidade", valor: 19_523 },
      { d: -1, dia: 6, tipo: "CORRETIVA" as const, descricao: "Troca de embreagem por uso indevido", valor: 142_000 },
      { d: -1, dia: 17, tipo: "MULTA" as const, descricao: "Multa por estacionamento proibido", valor: 19_523 },
      { d: 0, dia: 2, tipo: "AVARIA" as const, descricao: "Retrovisor quebrado", valor: 38_000 },
    ];
    for (const [k, o] of ocorrencias.entries()) {
      const quando = em(`${mesDe(agora, o.d)}-${String(o.dia).padStart(2, "0")}`);
      if (quando > agora || !veiculos.length) continue;
      const v = veiculos[k % veiculos.length];
      await prisma.manutencaoVeiculo.create({ data: { empresaId, veiculoId: v.id, tipo: o.tipo, descricao: `${o.descricao} (exemplo de desperdício)`, valorCentavos: o.valor, km: v.kmAtual, em: quando, registradoPor: finId } });
    }
    if (disj && almox) {
      for (const [d, qtd, dia] of [[-2, 3, 14], [-1, 5, 11]] as const) {
        await prisma.movimentoEstoque.create({ data: { empresaId, itemId: disj.id, tipo: "AJUSTE", origemId: almox.id, quantidade: -qtd, custoUnitCentavos: disj.custoCentavos, motivo: "Inventário: peças danificadas no transporte (exemplo)", usuarioId: finId, em: em(`${mesDe(agora, d)}-${dia}`) } });
      }
    }
  }

  await prisma.empresa.update({ where: { id: empresaId }, data: { proximoNumeroContrato: num.contrato, proximoNumeroProjeto: num.projeto, proximoNumeroOS: num.os } });
}
