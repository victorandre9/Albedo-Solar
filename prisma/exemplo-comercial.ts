/**
 * Dados comerciais de EXEMPLO para a demonstração: metas, leads, visitas, orçamentos,
 * vendas aprovadas e comissões, coerentes entre si (geradas pelas regras do sistema).
 * Idempotente por mês: só gera o mês que ainda não tem metas de exemplo.
 */
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { aoAprovarOrcamento } from "@/servicos/comissoes";
import { hojeIso } from "@/lib/datas";
import type { OrigemContato, Prisma, TipoLinha } from "@/generated/prisma/client";

const DIA = 86_400_000;

/** Quanto do esperado cada vendedor entrega (uns acima, outros abaixo do ritmo). */
const FATOR: Record<string, number> = {
  carlos: 1.15, rafael: 0.97, julia: 0.72, pedro: 1.04, lucia: 0.58,
  ana: 1.1, bruna: 0.88, caio: 0.62,
};
const APOIO: Record<string, string[]> = { ana: ["carlos", "rafael"], bruna: ["julia", "pedro"], caio: ["lucia"] };
const EXTERNOS = ["carlos", "rafael", "julia", "pedro", "lucia"];
const INTERNOS = ["ana", "bruna", "caio"];

const META_EXTERNO = { FATURAMENTO: 9_000_000, VISITAS: 36, PROPOSTAS: 18, CONTRATOS: 6 };
const META_INTERNO = { FATURAMENTO: 4_000_000, AGENDAMENTOS: 30, PROPOSTAS: 14, CONTRATOS: 4 };

const CLIENTES = [
  ["Mercado Bom Preço (exemplo)", "PJ", "Lourdes", "COMERCIO"], ["Residência Almeida (exemplo)", "PF", "Belvedere", "RESIDENCIA"],
  ["Clínica Vida (exemplo)", "PJ", "Funcionários", "COMERCIO"], ["Condomínio Jardins (exemplo)", "PJ", "Castelo", "CONDOMINIO"],
  ["Residência Souza (exemplo)", "PF", "Pampulha", "RESIDENCIA"], ["Oficina do Zé (exemplo)", "PJ", "Barreiro", "COMERCIO"],
  ["Escola Aprender (exemplo)", "PJ", "Venda Nova", "COMERCIO"], ["Residência Costa (exemplo)", "PF", "Eldorado", "RESIDENCIA"],
  ["Galpão Logística BH (exemplo)", "PJ", "Cidade Industrial", "INDUSTRIA"], ["Residência Lima (exemplo)", "PF", "Buritis", "RESIDENCIA"],
  ["Restaurante Sabor (exemplo)", "PJ", "Savassi", "COMERCIO"], ["Residência Rocha (exemplo)", "PF", "Mangabeiras", "RESIDENCIA"],
  ["Academia Força (exemplo)", "PJ", "Santa Efigênia", "COMERCIO"], ["Residência Martins (exemplo)", "PF", "Ouro Preto", "RESIDENCIA"],
  ["Hotel Central (exemplo)", "PJ", "Centro", "COMERCIO"],
] as const;

const MOTIVO_LEAD = ["Sem retorno do cliente", "Fora da área de atendimento", "Só queria preço", "Fechou com concorrente"];
const MOTIVO_RECUSA = ["Preço acima do esperado", "Fechou com concorrente", "Adiou a obra", "Financiamento não aprovado"];
const ORIGENS: OrigemContato[] = ["WHATSAPP", "GOOGLE", "INDICACAO", "INSTAGRAM", "TELEFONE", "SITE", "PAGINA_BAIRRO"];

/** Gerador pseudoaleatório determinístico (mesmos dados a cada execução do mesmo mês). */
function sorteio(semente: string) {
  let s = [...semente].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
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

function venda(valor: number, sortear: () => number): { linha: TipoLinha; titulo: string; descricao: string } {
  if (valor >= 1_500_000) {
    const kwp = Math.max(2, Math.round((valor / 450_000) * 10) / 10);
    return { linha: "ENERGIA_SOLAR", titulo: `Sistema fotovoltaico ${kwp.toLocaleString("pt-BR")} kWp (exemplo)`, descricao: `Kit fotovoltaico ${kwp.toLocaleString("pt-BR")} kWp instalado e homologado` };
  }
  const opcoes = [
    { linha: "CARREGADOR_VEICULAR" as const, titulo: "Carregador veicular 7 kW (exemplo)", descricao: "Carregador veicular com infraestrutura dedicada" },
    { linha: "PADRAO_CEMIG" as const, titulo: "Adequação de padrão de entrada (exemplo)", descricao: "Padrão de entrada conforme norma da concessionária" },
    { linha: "LAUDO_TECNICO" as const, titulo: "Laudo de SPDA com ART (exemplo)", descricao: "Inspeção e laudo de SPDA com ART" },
    { linha: "COMERCIAL" as const, titulo: "Revisão do quadro geral (exemplo)", descricao: "Revisão e adequação do quadro de distribuição" },
  ];
  return opcoes[Math.floor(sortear() * opcoes.length)];
}

export async function comercialDeExemplo(empresaId: string, dominio: string, agora = new Date()) {
  const usuarios = await prisma.usuario.findMany({ where: { empresaId, email: { endsWith: `@${dominio}` } }, select: { id: true, email: true } });
  const id = (apelido: string) => usuarios.find((u) => u.email === `${apelido}@${dominio}`)?.id;
  if ([...EXTERNOS, ...INTERNOS].some((a) => !id(a))) return;

  // Apoio interno → externo (uma vez).
  if ((await prisma.apoioVendedor.count({ where: { empresaId } })) === 0) {
    await prisma.apoioVendedor.createMany({ data: Object.entries(APOIO).flatMap(([i, es]) => es.map((e) => ({ empresaId, internoId: id(i)!, externoId: id(e)! }))) });
  }
  const apoiador = (externo: string) => Object.entries(APOIO).find(([, es]) => es.includes(externo))![0];

  // Carteira de clientes de exemplo (uma vez): 3 por externo, com o interno que apoia.
  if (!(await prisma.cliente.findFirst({ where: { empresaId, nome: CLIENTES[0][0] } }))) {
    for (const [n, [nome, tipo, bairro, tipoImovel]] of CLIENTES.entries()) {
      const externo = EXTERNOS[n % EXTERNOS.length];
      await prisma.cliente.create({
        data: {
          empresaId, nome, tipo, origem: ORIGENS[n % ORIGENS.length], whatsapp: `319000001${String(n).padStart(2, "0")}`, donoId: id(externo),
          imoveis: { create: { empresaId, logradouro: "Rua de Exemplo", numero: String(100 + n * 10), bairro, cidade: "Belo Horizonte", uf: "MG", tipo: tipoImovel } },
          apoios: { create: { empresaId, usuarioId: id(apoiador(externo))! } },
        },
      });
    }
  }
  const clientes = await prisma.cliente.findMany({ where: { empresaId, donoId: { not: null }, nome: { endsWith: "(exemplo)" } }, select: { id: true, donoId: true, imoveis: { select: { id: true }, take: 1 } } });
  const clientesDe = (externo: string) => clientes.filter((c) => c.donoId === id(externo));
  const linhas = Object.fromEntries((await prisma.linhaServico.findMany({ where: { empresaId } })).map((l) => [l.tipo, l.id]));
  const empresa = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { minutosRespostaLead: true } });

  const mesAtual = hojeIso(agora).slice(0, 7);
  const [a, m] = mesAtual.split("-").map(Number);
  // Três meses: dois fechados e o atual (histórico para as séries da diretoria).
  const meses = [2, 1, 0].map((k) => {
    const d = new Date(Date.UTC(a, m - 1 - k, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  const fimDoMes = (mes: string) => new Date(Math.min(agora.getTime(), em(`${mes}-28`, "12:00").getTime() + 5 * DIA));
  for (const mes of meses) {
    if ((await prisma.metaIndicador.count({ where: { empresaId, mes, indicador: { in: ["VISITAS", "PROPOSTAS", "CONTRATOS", "AGENDAMENTOS"] } } })) > 0) continue;
    const limite = mes === mesAtual ? agora : fimDoMes(mes);
    await gerarMes(mes, limite);
    console.log(`Dados comerciais de exemplo de ${mes} criados.`);
  }

  async function gerarMes(mes: string, limite: Date) {
    const sortear = sorteio(`${empresaId}-${mes}`);
    const { todos, ate } = diasUteis(mes, limite);
    // Cada mês tem seu ritmo (meses fechados não saem idênticos).
    const f = (ate.length / todos.length) * (0.86 + sortear() * 0.28);
    const diaN = (k: number) => ate[k % Math.max(1, ate.length)];
    const proximoDia = (d: string) => todos.find((x) => x > d) ?? d;

    // Metas.
    for (const e of EXTERNOS) {
      await prisma.meta.upsert({ where: { vendedorId_mes: { vendedorId: id(e)!, mes } }, create: { empresaId, vendedorId: id(e)!, mes, valorCentavos: META_EXTERNO.FATURAMENTO }, update: {} });
      await prisma.metaIndicador.createMany({ data: (["VISITAS", "PROPOSTAS", "CONTRATOS"] as const).map((i) => ({ empresaId, usuarioId: id(e)!, mes, indicador: i, valor: META_EXTERNO[i] })), skipDuplicates: true });
    }
    for (const i of INTERNOS) {
      await prisma.meta.upsert({ where: { vendedorId_mes: { vendedorId: id(i)!, mes } }, create: { empresaId, vendedorId: id(i)!, mes, valorCentavos: META_INTERNO.FATURAMENTO }, update: {} });
      await prisma.metaIndicador.createMany({ data: (["AGENDAMENTOS", "PROPOSTAS", "CONTRATOS"] as const).map((x) => ({ empresaId, usuarioId: id(i)!, mes, indicador: x, valor: META_INTERNO[x] })), skipDuplicates: true });
    }
    if (!ate.length) return;

    // Visitas agendadas pelos internos para os externos que apoiam (≈80% acontecem).
    const feitasPorExterno: Record<string, number> = {};
    const visitas: Prisma.VisitaCreateManyInput[] = [];
    for (const i of INTERNOS) {
      const n = Math.round(META_INTERNO.AGENDAMENTOS * f * FATOR[i]);
      for (let k = 0; k < n; k++) {
        const e = APOIO[i][k % APOIO[i].length];
        const c = clientesDe(e)[k % clientesDe(e).length];
        const criada = diaN(k);
        const para = em(proximoDia(criada), ["09:00", "11:00", "14:00", "16:00"][k % 4]);
        const passou = para < limite;
        const status = !passou ? "AGENDADA" : k % 5 === 4 ? "CANCELADA" : "FEITA";
        if (status === "FEITA") feitasPorExterno[e] = (feitasPorExterno[e] ?? 0) + 1;
        visitas.push({
          empresaId, vendedorId: id(e)!, clienteId: c.id, imovelId: c.imoveis[0]?.id, agendadaPara: para, agendadaPorId: id(i), criadaEm: new Date(Math.min(em(criada, "08:30").getTime(), limite.getTime() - 3_600_000)),
          objetivo: ["Apresentar proposta (exemplo)", "Visita técnica (exemplo)", "Levantamento para orçamento (exemplo)"][k % 3], status,
          ...(status === "FEITA" ? { checkinEm: para, checkoutEm: new Date(para.getTime() + 3_600_000), resultado: "Visita realizada (exemplo)" } : {}),
        });
      }
    }
    // Visitas que o próprio externo agendou, até completar o ritmo dele.
    for (const e of EXTERNOS) {
      const alvo = Math.round(META_EXTERNO.VISITAS * f * FATOR[e]);
      const faltam = Math.max(0, alvo - (feitasPorExterno[e] ?? 0));
      for (let k = 0; k < faltam; k++) {
        const c = clientesDe(e)[k % clientesDe(e).length];
        const dia = diaN(k * 2 + 1);
        const para = em(dia, ["08:30", "10:30", "13:30", "15:30", "17:00"][k % 5]);
        if (para >= limite) continue;
        visitas.push({
          empresaId, vendedorId: id(e)!, clienteId: c.id, imovelId: c.imoveis[0]?.id, agendadaPara: para, agendadaPorId: id(e), criadaEm: new Date(Math.min(em(dia, "07:30").getTime(), para.getTime() - 3_600_000)),
          objetivo: "Prospecção e acompanhamento (exemplo)", status: "FEITA", checkinEm: para, checkoutEm: new Date(para.getTime() + 2_700_000), resultado: "Cliente atendido (exemplo)",
        });
      }
    }
    await prisma.visita.createMany({ data: visitas });

    // Leads dos internos: tempo de resposta conforme o desempenho de cada um.
    for (const i of INTERNOS) {
      const n = Math.round(META_INTERNO.AGENDAMENTOS * f * FATOR[i] * 1.5) + 2;
      for (let k = 0; k < n; k++) {
        const criado = em(diaN(k), ["08:10", "09:40", "11:05", "13:20", "15:45", "17:30"][k % 6]);
        if (criado >= limite) continue;
        const resposta = Math.round((3 + sortear() * 20) / FATOR[i]);
        const r = sortear();
        const status = r < 0.5 ? "CONVERTIDO" : r < 0.8 ? "EM_ATENDIMENTO" : "PERDIDO";
        const e = APOIO[i][k % APOIO[i].length];
        await prisma.lead.create({
          data: {
            empresaId, nome: `Contato ${k + 1} de ${mes} (exemplo)`, whatsapp: `3190000${String(k).padStart(4, "0")}`, origem: ORIGENS[k % ORIGENS.length],
            linhaId: linhas[(["ENERGIA_SOLAR", "RESIDENCIAL", "CARREGADOR_VEICULAR", "LAUDO_TECNICO"] as const)[k % 4]], mensagem: "Pedido de orçamento (exemplo)",
            status, responsavelId: id(i), atribuidoEm: criado, prazoResposta: new Date(criado.getTime() + empresa.minutosRespostaLead * 60_000),
            respondidoEm: new Date(criado.getTime() + resposta * 60_000), criadoEm: criado,
            clienteId: status === "CONVERTIDO" ? clientesDe(e)[k % clientesDe(e).length].id : null,
            motivoPerda: status === "PERDIDO" ? MOTIVO_LEAD[k % MOTIVO_LEAD.length] : null,
          },
        });
      }
    }

    // Orçamentos enviados, vendas aprovadas (com comissão) e recusas.
    let numero = ((await prisma.orcamento.aggregate({ where: { empresaId }, _max: { numero: true } }))._max.numero ?? 0) + 1;
    const vendedores = [...EXTERNOS.map((v) => ({ v, meta: META_EXTERNO, externos: [v] })), ...INTERNOS.map((v) => ({ v, meta: META_INTERNO, externos: APOIO[v] }))];
    for (const { v, meta, externos } of vendedores) {
      const enviados = Math.max(1, Math.round(meta.PROPOSTAS * f * FATOR[v]));
      const aprovados = Math.min(enviados, Math.round(meta.CONTRATOS * f * FATOR[v]));
      const recusados = Math.min(enviados - aprovados, Math.round(enviados * 0.25));
      const receita = meta.FATURAMENTO * f * FATOR[v];
      for (let k = 0; k < enviados; k++) {
        const e = externos[k % externos.length];
        const c = clientesDe(e)[(k + 1) % clientesDe(e).length];
        const enviadoDia = diaN(k * 3);
        const enviadoEm = em(enviadoDia, "10:00");
        if (enviadoEm >= limite) continue;
        const aprova = k < aprovados;
        const recusa = !aprova && k < aprovados + recusados;
        // Não aprovados: metade solar (valor de sistema), metade serviços com preço da faixa do serviço.
        const valor = aprova
          ? Math.round(((receita / Math.max(1, aprovados)) * (0.8 + sortear() * 0.4)) / 100) * 100
          : sortear() < 0.5 ? Math.round((1_600_000 + sortear() * 2_400_000) / 100) * 100 : Math.round((250_000 + sortear() * 450_000) / 100) * 100;
        const t = venda(valor, sortear);
        const decidido = new Date(Math.max(enviadoEm.getTime() + 3_600_000, Math.min(enviadoEm.getTime() + 2 * DIA, limite.getTime() - 3_600_000)));
        const o = await prisma.orcamento.create({
          data: {
            empresaId, numero: numero++, clienteId: c.id, imovelId: c.imoveis[0]?.id, linhaId: linhas[t.linha], vendedorId: id(v)!, titulo: t.titulo,
            status: aprova ? "APROVADO" : recusa ? "RECUSADO" : "ENVIADO", tokenPublico: randomBytes(18).toString("base64url"), enviadoEm, criadoEm: enviadoEm,
            ...(recusa ? { recusadoEm: decidido, motivo: MOTIVO_RECUSA[k % MOTIVO_RECUSA.length] } : {}),
            ...(!aprova && !recusa ? { proximoContatoEm: new Date(enviadoEm.getTime() + 3 * DIA) } : {}),
            opcoes: { create: { empresaId, nivel: "RECOMENDADA", nome: "Recomendada", itens: { create: { empresaId, descricao: t.descricao, quantidade: 1, precoUnitCentavos: valor, custoUnitCentavos: Math.round(valor * 0.62) } } } },
          },
          include: { opcoes: { select: { id: true } } },
        });
        if (!aprova) continue;
        await prisma.$transaction(async (tx) => {
          await tx.orcamento.update({ where: { id: o.id }, data: { aprovadoEm: decidido, opcaoAprovadaId: o.opcoes[0].id, aprovadoPorNome: "Cliente (exemplo)", aprovadoVia: "LINK" } });
          await aoAprovarOrcamento(tx, o.id, decidido);
          // Vendas com mais de uma semana já tiveram o pagamento recebido: libera essa parcela.
          if (limite.getTime() - decidido.getTime() > 7 * DIA) {
            const pago = new Date(decidido.getTime() + 5 * DIA);
            await tx.orcamento.update({ where: { id: o.id }, data: { pagamentoEm: pago } });
            await tx.comissaoParcela.updateMany({ where: { orcamentoId: o.id, marco: "PAGAMENTO", status: "PREVISTA" }, data: { status: "LIBERADA", liberadaEm: pago } });
          }
        });
      }
    }
    // Mês anterior fechado: comissões liberadas já foram pagas.
    if (mes !== mesAtual) {
      const { ini, fim } = { ini: em(`${mes}-01`, "00:00"), fim: limite };
      await prisma.comissaoParcela.updateMany({ where: { empresaId, status: "LIBERADA", liberadaEm: { gte: ini, lt: fim } }, data: { status: "PAGA", pagaEm: new Date(Math.min(fim.getTime(), agora.getTime())) } });
    }
  }
}
