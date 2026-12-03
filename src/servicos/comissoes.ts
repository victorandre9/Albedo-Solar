import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { dividirComissao, participacoes } from "@/lib/comissao-calculo";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, proibido, validar } from "./erros";

const MARCOS = ["CONTRATO", "PAGAMENTO", "CONCLUSAO"] as const;

/** Gera as parcelas de comissão quando o orçamento é aprovado (marco "contrato" já liberado). */
export async function aoAprovarOrcamento(tx: Prisma.TransactionClient, orcamentoId: string, agora: Date) {
  const o = await tx.orcamento.findUniqueOrThrow({
    where: { id: orcamentoId },
    include: {
      empresa: { select: { modoCarteira: true } },
      cliente: { select: { donoId: true, apoios: { select: { usuarioId: true, percentual: true } } } },
      opcoes: { include: { itens: true } },
    },
  });
  const opcao = o.opcoes.find((x) => x.id === o.opcaoAprovadaId);
  if (!opcao) return;
  const base = totaisOpcao(opcao.itens).totalCentavos;
  const partes = participacoes({ modo: o.empresa.modoCarteira, donoId: o.cliente.donoId, vendedorId: o.vendedorId, apoios: o.cliente.apoios });
  const usuarios = await tx.usuario.findMany({ where: { id: { in: partes.map((p) => p.usuarioId) } }, select: { id: true, perfis: true } });
  const regras = await tx.regraComissao.findMany({ where: { empresaId: o.empresaId } });
  for (const p of partes) {
    const u = usuarios.find((x) => x.id === p.usuarioId);
    if (!u) continue;
    const tipo = u.perfis.includes("VENDEDOR_EXTERNO") ? "EXTERNO" : "INTERNO";
    const regra =
      regras.find((r) => r.tipoVendedor === tipo && o.linhaId && r.linhaId === o.linhaId) ?? regras.find((r) => r.tipoVendedor === tipo && !r.linhaId);
    if (!regra) {
      console.warn(`[comissao] Sem regra para ${tipo} no orçamento ${orcamentoId}: nenhuma comissão gerada.`);
      continue;
    }
    const total = Math.round((base * regra.percentual * p.parte) / 10_000);
    const valores = dividirComissao(total, { CONTRATO: regra.percContrato, PAGAMENTO: regra.percPagamento, CONCLUSAO: regra.percConclusao });
    await tx.comissaoParcela.createMany({
      data: MARCOS.filter((m) => valores[m] !== 0).map((m) => ({
        empresaId: o.empresaId,
        orcamentoId,
        vendedorId: u.id,
        marco: m,
        valorCentavos: valores[m],
        status: m === "CONTRATO" ? "LIBERADA" : "PREVISTA",
        liberadaEm: m === "CONTRATO" ? agora : null,
      })),
    });
  }
}

/** Cancelamento: parcelas não pagas são canceladas; as já pagas viram estorno (saldo negativo). */
export async function aoCancelarOrcamento(tx: Prisma.TransactionClient, orcamentoId: string, agora: Date) {
  await tx.comissaoParcela.updateMany({ where: { orcamentoId, status: { in: ["PREVISTA", "LIBERADA"] } }, data: { status: "CANCELADA" } });
  const pagas = await tx.comissaoParcela.findMany({ where: { orcamentoId, status: "PAGA", valorCentavos: { gt: 0 } } });
  if (pagas.length) {
    await tx.comissaoParcela.createMany({
      data: pagas.map((p) => ({
        empresaId: p.empresaId, orcamentoId, vendedorId: p.vendedorId, marco: p.marco,
        valorCentavos: -p.valorCentavos, status: "ESTORNO", liberadaEm: agora, estornoDeId: p.id,
      })),
    });
  }
}

/** Libera as parcelas de um marco (pagamento recebido ou serviço concluído). */
export async function registrarMarco(ctx: Contexto, orcamentoId: string, marco: "PAGAMENTO" | "CONCLUSAO", agora = new Date()) {
  if (marco === "PAGAMENTO") exigirPerfil(ctx, "FINANCEIRO", "GESTOR_COMERCIAL");
  else exigirPerfil(ctx, "FINANCEIRO", "GESTOR_COMERCIAL", "ENGENHEIRO", "ATENDENTE");
  const o = await dbDaEmpresa(ctx.empresaId).orcamento.findFirst({ where: { id: orcamentoId } });
  if (!o) throw naoEncontrado("Orçamento");
  if (o.status !== "APROVADO") throw new ErroDominio("INVALIDO", "Só venda aprovada tem marcos de comissão.");
  const campo = marco === "PAGAMENTO" ? "pagamentoEm" : "concluidoEm";
  if (o[campo]) throw new ErroDominio("INVALIDO", "Este marco já foi registrado.");
  await prisma.$transaction([
    prisma.orcamento.update({ where: { id: orcamentoId }, data: { [campo]: agora } }),
    prisma.comissaoParcela.updateMany({ where: { orcamentoId, marco, status: "PREVISTA" }, data: { status: "LIBERADA", liberadaEm: agora } }),
  ]);
}

/**
 * Paga ao vendedor tudo que está liberado, descontando estornos. Se o saldo for zero ou negativo,
 * nada é pago e o saldo negativo fica para as próximas comissões. Devolve o valor pago.
 */
export async function pagarComissoes(ctx: Contexto, vendedorId: string, agora = new Date()): Promise<number> {
  exigirPerfil(ctx, "FINANCEIRO");
  return prisma.$transaction(async (tx) => {
    const abertas = await tx.comissaoParcela.findMany({ where: { empresaId: ctx.empresaId, vendedorId, status: { in: ["LIBERADA", "ESTORNO"] } } });
    const saldo = abertas.reduce((t, p) => t + p.valorCentavos, 0);
    if (saldo <= 0) return 0;
    // Só paga se nada mudou desde a leitura (outro pagamento ou cancelamento em paralelo).
    const r = await tx.comissaoParcela.updateMany({
      where: { id: { in: abertas.map((p) => p.id) }, status: { in: ["LIBERADA", "ESTORNO"] } },
      data: { status: "PAGA", pagaEm: agora },
    });
    if (r.count !== abertas.length) throw new ErroDominio("INVALIDO", "As comissões mudaram durante o pagamento. Confira e tente novamente.");
    return saldo;
  });
}

export async function extrato(ctx: Contexto, vendedorId = ctx.usuarioId) {
  if (vendedorId !== ctx.usuarioId && !temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO")) throw proibido();
  const parcelas = await dbDaEmpresa(ctx.empresaId).comissaoParcela.findMany({
    where: { vendedorId },
    include: { orcamento: { select: { id: true, numero: true, titulo: true, cliente: { select: { nome: true } } } } },
    orderBy: { criadaEm: "desc" },
    take: 300,
  });
  const soma = (f: (p: (typeof parcelas)[number]) => boolean) => parcelas.filter(f).reduce((t, p) => t + p.valorCentavos, 0);
  return {
    parcelas,
    resumo: {
      aReceberCentavos: soma((p) => p.status === "LIBERADA" || p.status === "ESTORNO"),
      previstoCentavos: soma((p) => p.status === "PREVISTA"),
      pagoCentavos: soma((p) => p.status === "PAGA"),
    },
  };
}

const regra = z
  .object({
    tipoVendedor: z.enum(["INTERNO", "EXTERNO"]),
    linhaId: z.string().min(1).nullable().optional(),
    percentual: z.number({ error: "Informe o percentual." }).min(0).max(100),
    percContrato: z.number().int().min(0).max(100),
    percPagamento: z.number().int().min(0).max(100),
    percConclusao: z.number().int().min(0).max(100),
  })
  .refine((r) => r.percContrato + r.percPagamento + r.percConclusao === 100, "Contrato + pagamento + conclusão devem somar 100%.");

/** Cria ou substitui a regra (tipo + linha). */
export async function salvarRegraComissao(ctx: Contexto, entrada: z.input<typeof regra>) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const d = validar(regra, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (d.linhaId && !(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  await db.$transaction([
    db.regraComissao.deleteMany({ where: { tipoVendedor: d.tipoVendedor, linhaId: d.linhaId ?? null } }),
    db.regraComissao.create({ data: { ...d, linhaId: d.linhaId ?? null, empresaId: ctx.empresaId } }),
  ]);
}

export async function listarRegras(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).regraComissao.findMany({ orderBy: [{ tipoVendedor: "asc" }, { linhaId: "asc" }] });
}

export async function removerRegra(ctx: Contexto, id: string) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  await dbDaEmpresa(ctx.empresaId).regraComissao.deleteMany({ where: { id } });
}

const mes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês no formato AAAA-MM.");

export async function definirMeta(ctx: Contexto, vendedorId: string, m: string, valorCentavos: number) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const d = validar(z.object({ mes, valorCentavos: z.number().int().min(0).max(2_147_483_647) }), { mes: m, valorCentavos });
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.usuario.findFirst({ where: { id: vendedorId }, select: { id: true } }))) throw naoEncontrado("Vendedor");
  await db.meta.upsert({
    where: { vendedorId_mes: { vendedorId, mes: d.mes } },
    create: { empresaId: ctx.empresaId, vendedorId, mes: d.mes, valorCentavos: d.valorCentavos },
    update: { valorCentavos: d.valorCentavos },
  });
}

/** Limites do mês no fuso de Brasília. */
export function limitesMes(m: string) {
  const [a, mm] = m.split("-").map(Number);
  const ini = new Date(`${m}-01T00:00:00-03:00`);
  const prox = mm === 12 ? `${a + 1}-01` : `${a}-${String(mm + 1).padStart(2, "0")}`;
  return { ini, fim: new Date(`${prox}-01T00:00:00-03:00`) };
}

export async function ranking(ctx: Contexto, m: string) {
  validar(mes, m);
  const { ini, fim } = limitesMes(m);
  const db = dbDaEmpresa(ctx.empresaId);
  const [vendedores, aprovados, enviados, metas] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] } }, select: { id: true, nome: true, perfis: true } }),
    db.orcamento.findMany({
      where: { aprovadoEm: { gte: ini, lt: fim }, status: "APROVADO" },
      include: { opcoes: { include: { itens: true } }, linha: { select: { nome: true } } },
    }),
    db.orcamento.groupBy({ by: ["vendedorId"], where: { enviadoEm: { gte: ini, lt: fim } }, _count: true }),
    db.meta.findMany({ where: { mes: m } }),
  ]);
  const linhas = vendedores.map((v) => {
    const meus = aprovados.filter((o) => o.vendedorId === v.id);
    const vendidoCentavos = meus.reduce((t, o) => t + totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos, 0);
    const env = enviados.find((e) => e.vendedorId === v.id)?._count ?? 0;
    const metaCentavos = metas.find((x) => x.vendedorId === v.id)?.valorCentavos ?? 0;
    const porLinha: Record<string, number> = {};
    for (const o of meus) {
      const k = o.linha?.nome ?? "Sem linha";
      porLinha[k] = (porLinha[k] ?? 0) + totaisOpcao(o.opcoes.find((x) => x.id === o.opcaoAprovadaId)?.itens ?? []).totalCentavos;
    }
    return {
      vendedorId: v.id,
      nome: v.nome,
      tipo: v.perfis.includes("VENDEDOR_EXTERNO") ? ("EXTERNO" as const) : ("INTERNO" as const),
      vendidoCentavos,
      aprovados: meus.length,
      enviados: env,
      conversao: env > 0 ? meus.length / env : 0,
      metaCentavos,
      atingido: metaCentavos > 0 ? vendidoCentavos / metaCentavos : 0,
      porLinha,
    };
  });
  const ordenar = (a: (typeof linhas)[number], b: (typeof linhas)[number]) => b.vendidoCentavos - a.vendidoCentavos;
  return { internos: linhas.filter((l) => l.tipo === "INTERNO").sort(ordenar), externos: linhas.filter((l) => l.tipo === "EXTERNO").sort(ordenar) };
}
