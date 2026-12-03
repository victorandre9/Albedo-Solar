import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";

/** Perfis que enxergam todos os clientes (operação e gestão). */
const VEEM_TODOS = ["DONO", "GESTOR_COMERCIAL", "ATENDENTE", "ENGENHEIRO", "FINANCEIRO"] as const;

/**
 * Filtro de carteira para Cliente conforme o modo da empresa:
 * - externo: só os clientes de que é dono (e, no compartilhado, os que apoia);
 * - interno: os seus, os sem dono e (no modo "externo dono") os dos externos que apoia;
 * - gestão e operação: todos.
 */
export async function filtroCarteira(ctx: Contexto): Promise<Prisma.ClienteWhereInput> {
  if (ctx.perfis.some((p) => (VEEM_TODOS as readonly string[]).includes(p))) return {};
  const { modoCarteira } = await prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId }, select: { modoCarteira: true } });
  const me = ctx.usuarioId;
  const ou: Prisma.ClienteWhereInput[] = [{ donoId: me }];
  if (modoCarteira === "COMPARTILHADA") ou.push({ apoios: { some: { usuarioId: me } } });
  if (ctx.perfis.includes("VENDEDOR_INTERNO")) {
    ou.push({ donoId: null });
    if (modoCarteira === "EXTERNO_DONO_INTERNO_APOIA") ou.push({ dono: { apoiadoPor: { some: { internoId: me } } } });
  }
  return { OR: ou };
}

async function vendedorDaEmpresa(ctx: Contexto, id: string) {
  const u = await dbDaEmpresa(ctx.empresaId).usuario.findFirst({ where: { id, ativo: true }, select: { perfis: true } });
  if (!u || !u.perfis.some((p) => p === "VENDEDOR_INTERNO" || p === "VENDEDOR_EXTERNO" || p === "GESTOR_COMERCIAL" || p === "DONO")) {
    throw new ErroDominio("INVALIDO", "Escolha um vendedor ativo da empresa.", { donoId: "Escolha um vendedor ativo." });
  }
}

/** Define quais externos um vendedor interno apoia (substitui a lista). */
export async function definirApoios(ctx: Contexto, internoId: string, externosIds: string[]) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const db = dbDaEmpresa(ctx.empresaId);
  const interno = await db.usuario.findFirst({ where: { id: internoId, perfis: { has: "VENDEDOR_INTERNO" } }, select: { id: true } });
  if (!interno) throw naoEncontrado("Vendedor interno");
  const ids = [...new Set(externosIds)];
  const externos = await db.usuario.count({ where: { id: { in: ids }, perfis: { has: "VENDEDOR_EXTERNO" } } });
  if (externos !== ids.length) throw new ErroDominio("INVALIDO", "Escolha só vendedores externos da empresa.");
  await prisma.$transaction([
    prisma.apoioVendedor.deleteMany({ where: { internoId, empresaId: ctx.empresaId } }),
    prisma.apoioVendedor.createMany({ data: ids.map((externoId) => ({ internoId, externoId, empresaId: ctx.empresaId })) }),
  ]);
}

export async function listarApoios(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).apoioVendedor.findMany({
    include: { interno: { select: { id: true, nome: true } }, externo: { select: { id: true, nome: true, regiao: true } } },
  });
}

const carteira = z.object({
  donoId: z.string().nullable(),
  apoios: z
    .array(z.object({ usuarioId: z.string().min(1), percentual: z.number().int().min(0).max(100).nullable().optional() }))
    .max(10)
    .optional(),
});

/** Responsável pela carteira e apoios de um cliente. Percentuais (modo compartilhado) somam no máximo 100. */
export async function definirCarteiraCliente(ctx: Contexto, clienteId: string, entrada: z.input<typeof carteira>) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const d = validar(carteira, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { id: clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  if (d.donoId) await vendedorDaEmpresa(ctx, d.donoId);
  const apoios = d.apoios ?? [];
  for (const a of apoios) await vendedorDaEmpresa(ctx, a.usuarioId);
  const soma = apoios.reduce((t, a) => t + (a.percentual ?? 0), 0);
  if (soma > 100) throw new ErroDominio("INVALIDO", "A soma dos percentuais de apoio passa de 100%.");
  await prisma.$transaction([
    prisma.cliente.update({ where: { id: clienteId, empresaId: ctx.empresaId }, data: { donoId: d.donoId } }),
    ...(d.apoios
      ? [
          prisma.clienteApoio.deleteMany({ where: { clienteId, empresaId: ctx.empresaId } }),
          prisma.clienteApoio.createMany({
            data: apoios.map((a) => ({ clienteId, usuarioId: a.usuarioId, percentual: a.percentual ?? null, empresaId: ctx.empresaId })),
          }),
        ]
      : []),
  ]);
}

const configVendedor = z.object({
  bairros: z.array(z.string().trim().min(2).max(60)).max(100),
  linhasVenda: z.array(z.enum(["PLANTAO_24H", "RESIDENCIAL", "COMERCIAL", "ENERGIA_SOLAR", "CARREGADOR_VEICULAR", "PROJETO_ELETRICO", "LAUDO_TECNICO", "PADRAO_CEMIG"])),
  recebeLeads: z.boolean(),
});

/** Bairros, linhas e se o vendedor entra na distribuição automática. */
export async function configurarVendedor(ctx: Contexto, id: string, entrada: z.input<typeof configVendedor>) {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const d = validar(configVendedor, entrada);
  const r = await dbDaEmpresa(ctx.empresaId).usuario.updateMany({
    where: { id, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] } },
    data: { ...d, bairros: [...new Set(d.bairros)] },
  });
  if (r.count === 0) throw naoEncontrado("Vendedor");
}

export async function definirDistribuicao(ctx: Contexto, modo: "RODIZIO" | "REGIAO" | "LINHA") {
  exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const m = validar(z.enum(["RODIZIO", "REGIAO", "LINHA"], { error: "Escolha a regra de distribuição." }), modo);
  await prisma.empresa.update({ where: { id: ctx.empresaId }, data: { modoDistribuicao: m } });
}

/** Vendedores com sua configuração comercial e tamanho da carteira. */
export async function listarVendedores(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).usuario.findMany({
    where: { ativo: true, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] } },
    select: {
      id: true, nome: true, perfis: true, regiao: true, bairros: true, linhasVenda: true, recebeLeads: true,
      _count: { select: { clientesDono: true } },
      apoiaExternos: { select: { externoId: true } },
    },
    orderBy: { nome: "asc" },
  });
}
