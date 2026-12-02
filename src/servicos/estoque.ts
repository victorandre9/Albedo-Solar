import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";

const OPERAM = ["ATENDENTE", "ENGENHEIRO", "FINANCEIRO"] as const;

/** Almoxarifado da empresa (criado na primeira vez). */
export async function almoxarifado(ctx: Contexto) {
  return almoxarifadoDe(prisma, ctx.empresaId);
}

async function almoxarifadoDe(tx: Prisma.TransactionClient, empresaId: string) {
  const a = await tx.localEstoque.findFirst({ where: { empresaId, tipo: "ALMOXARIFADO" }, orderBy: { id: "asc" } });
  return a ?? tx.localEstoque.create({ data: { empresaId, nome: "Almoxarifado", tipo: "ALMOXARIFADO" } });
}

async function produto(ctx: Contexto, itemId: string) {
  const i = await dbDaEmpresa(ctx.empresaId).itemCatalogo.findFirst({ where: { id: itemId, tipo: "PRODUTO" } });
  if (!i) throw new ErroDominio("INVALIDO", "Escolha um produto do catálogo.");
  return i;
}

async function local(ctx: Contexto, id: string) {
  const l = await dbDaEmpresa(ctx.empresaId).localEstoque.findFirst({ where: { id } });
  if (!l) throw naoEncontrado("Local de estoque");
  return l;
}

async function somar(tx: Prisma.TransactionClient, empresaId: string, localId: string, itemId: string, delta: number) {
  return tx.saldoEstoque.upsert({
    where: { localId_itemId: { localId, itemId } },
    create: { empresaId, localId, itemId, quantidade: delta },
    update: { quantidade: { increment: delta } },
  });
}

const qtd = z.number({ error: "Informe a quantidade." }).positive("Quantidade maior que zero.").max(1_000_000);

const entrada = z.object({
  itemId: z.string().min(1),
  quantidade: qtd,
  localId: z.string().min(1).optional(),
  custoUnitCentavos: z.number().int().min(0).max(2_147_483_647).optional(),
  notaReferencia: z.string().trim().max(60).optional(),
});

/** Entrada manual. O número da nota é só referência: o Albedo não lê nem emite nota. */
export async function entradaEstoque(ctx: Contexto, e: z.input<typeof entrada>) {
  exigirPerfil(ctx, ...OPERAM);
  const d = validar(entrada, e);
  await produto(ctx, d.itemId);
  const destino = d.localId ? await local(ctx, d.localId) : await almoxarifado(ctx);
  await prisma.$transaction([
    prisma.saldoEstoque.upsert({
      where: { localId_itemId: { localId: destino.id, itemId: d.itemId } },
      create: { empresaId: ctx.empresaId, localId: destino.id, itemId: d.itemId, quantidade: d.quantidade },
      update: { quantidade: { increment: d.quantidade } },
    }),
    prisma.movimentoEstoque.create({
      data: { empresaId: ctx.empresaId, itemId: d.itemId, tipo: "ENTRADA", destinoId: destino.id, quantidade: d.quantidade, custoUnitCentavos: d.custoUnitCentavos, notaReferencia: d.notaReferencia, usuarioId: ctx.usuarioId },
    }),
  ]);
}

const transf = z.object({ itemId: z.string().min(1), origemId: z.string().min(1), destinoId: z.string().min(1), quantidade: qtd }).refine((t) => t.origemId !== t.destinoId, "Origem e destino iguais.");

export async function transferir(ctx: Contexto, e: z.input<typeof transf>) {
  exigirPerfil(ctx, ...OPERAM);
  const d = validar(transf, e);
  await produto(ctx, d.itemId);
  await local(ctx, d.origemId);
  await local(ctx, d.destinoId);
  await prisma.$transaction(async (tx) => {
    // Desconta só se houver saldo (condição no próprio update evita saldo negativo em paralelo).
    const r = await tx.saldoEstoque.updateMany({
      where: { localId: d.origemId, itemId: d.itemId, quantidade: { gte: d.quantidade } },
      data: { quantidade: { decrement: d.quantidade } },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "Saldo insuficiente na origem.");
    await somar(tx, ctx.empresaId, d.destinoId, d.itemId, d.quantidade);
    await tx.movimentoEstoque.create({ data: { empresaId: ctx.empresaId, itemId: d.itemId, tipo: "TRANSFERENCIA", origemId: d.origemId, destinoId: d.destinoId, quantidade: d.quantidade, usuarioId: ctx.usuarioId } });
  });
}

/**
 * Material usado em OS: sai do veículo que o técnico está usando; sem veículo, do almoxarifado.
 * Pode ficar negativo (o técnico usou o que não estava registrado): aparece para acerto no estoque.
 */
export async function consumirNaOS(
  tx: Prisma.TransactionClient,
  d: { empresaId: string; tecnicoId: string; usuarioId: string; itemId: string; quantidade: number; osId: string },
) {
  const uso = await tx.usoVeiculo.findFirst({ where: { empresaId: d.empresaId, tecnicoId: d.tecnicoId, fim: null } });
  const doVeiculo = uso ? await tx.localEstoque.findUnique({ where: { veiculoId: uso.veiculoId } }) : null;
  const origem = doVeiculo ?? (await almoxarifadoDe(tx, d.empresaId));
  await somar(tx, d.empresaId, origem.id, d.itemId, -d.quantidade);
  await tx.movimentoEstoque.create({
    data: { empresaId: d.empresaId, itemId: d.itemId, tipo: "SAIDA_OS", origemId: origem.id, quantidade: d.quantidade, osId: d.osId, usuarioId: d.usuarioId },
  });
}

export async function locais(ctx: Contexto) {
  await almoxarifado(ctx);
  return dbDaEmpresa(ctx.empresaId).localEstoque.findMany({ orderBy: [{ tipo: "asc" }, { nome: "asc" }] });
}

export async function saldos(ctx: Contexto, itemId?: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.saldoEstoque.findMany({ where: { itemId }, include: { local: { select: { nome: true, tipo: true } } } });
  const itens = Object.fromEntries((await db.itemCatalogo.findMany({ where: { id: { in: [...new Set(lista.map((s) => s.itemId))] } }, select: { id: true, nome: true, unidade: true } })).map((i) => [i.id, i]));
  return lista.map((s) => ({ ...s, item: itens[s.itemId] }));
}

export async function definirMinimo(ctx: Contexto, e: { localId: string; itemId: string; minimo: number }) {
  exigirPerfil(ctx, ...OPERAM);
  const d = validar(z.object({ localId: z.string().min(1), itemId: z.string().min(1), minimo: z.number().min(0).max(1_000_000) }), e);
  await produto(ctx, d.itemId);
  await local(ctx, d.localId);
  await prisma.saldoEstoque.upsert({
    where: { localId_itemId: { localId: d.localId, itemId: d.itemId } },
    create: { empresaId: ctx.empresaId, localId: d.localId, itemId: d.itemId, minimo: d.minimo },
    update: { minimo: d.minimo },
  });
}

/** Itens abaixo do mínimo em cada local (no veículo: o kit mínimo a repor). */
export async function aRepor(ctx: Contexto) {
  const s = await saldos(ctx);
  return s.filter((x) => x.minimo > x.quantidade).map((x) => ({ ...x, faltam: x.minimo - x.quantidade }));
}

/** Ajuste de contagem (inventário): define a quantidade real com justificativa. */
export async function ajustarEstoque(ctx: Contexto, e: { localId: string; itemId: string; quantidade: number; motivo: string }) {
  exigirPerfil(ctx, ...OPERAM);
  const d = validar(z.object({ localId: z.string().min(1), itemId: z.string().min(1), quantidade: z.number().min(0).max(1_000_000), motivo: z.string().trim().min(3, "Explique o ajuste.").max(200) }), e);
  await produto(ctx, d.itemId);
  await local(ctx, d.localId);
  await prisma.$transaction(async (tx) => {
    const atual = await tx.saldoEstoque.findUnique({ where: { localId_itemId: { localId: d.localId, itemId: d.itemId } } });
    const diferenca = d.quantidade - (atual?.quantidade ?? 0);
    await tx.saldoEstoque.upsert({
      where: { localId_itemId: { localId: d.localId, itemId: d.itemId } },
      create: { empresaId: ctx.empresaId, localId: d.localId, itemId: d.itemId, quantidade: d.quantidade },
      update: { quantidade: d.quantidade },
    });
    await tx.movimentoEstoque.create({ data: { empresaId: ctx.empresaId, itemId: d.itemId, tipo: "AJUSTE", destinoId: d.localId, quantidade: diferenca, motivo: d.motivo, usuarioId: ctx.usuarioId } });
  });
}

export async function movimentos(ctx: Contexto, take = 50) {
  return dbDaEmpresa(ctx.empresaId).movimentoEstoque.findMany({ orderBy: { em: "desc" }, take });
}
