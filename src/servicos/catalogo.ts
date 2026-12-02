import { z } from "zod";
import { dbDaEmpresa } from "@/lib/db";
import { podeAcessarModulo } from "@/lib/permissoes";
import { exigirDono, type Contexto } from "./contexto";
import { conflito, ehViolacaoUnica, ErroDominio, naoEncontrado, proibido, validar } from "./erros";

/** Catálogo é lido por quem vê estoque e por quem vende (orçamentos). */
function exigirLeituraCatalogo(ctx: Contexto) {
  if (!podeAcessarModulo(ctx.perfis, "estoque") && !podeAcessarModulo(ctx.perfis, "comercial")) throw proibido();
}

/** Limite do Int do Postgres (R$ 21 milhões). */
const centavos = z.number({ error: "Informe o valor." }).int().min(0, "Valor não pode ser negativo.").max(2_147_483_647, "Valor alto demais.");
const opcional = (max: number) => z.string().trim().max(max).transform((v) => v || null).optional();

const base = z.object({
  tipo: z.enum(["SERVICO", "PRODUTO"]),
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  codigo: opcional(40),
  descricao: opcional(2000),
  linhaId: z.string().transform((v) => v || null).nullable().optional(),
  unidade: z.string().trim().min(1).max(10).optional(),
  precoCentavos: centavos,
  custoCentavos: centavos.optional(),
  tempoPadraoMin: z.number().int().min(0).max(100_000).nullable().optional(),
  garantiaDias: z.number().int().min(0).max(3650).nullable().optional(),
  ativo: z.boolean().optional(),
});

async function conferirLinha(ctx: Contexto, linhaId: string | null | undefined) {
  if (!linhaId) return;
  const ok = await dbDaEmpresa(ctx.empresaId).linhaServico.findFirst({ where: { id: linhaId }, select: { id: true } });
  if (!ok) throw new ErroDominio("INVALIDO", "Linha de serviço inválida.", { linhaId: "Linha de serviço inválida." });
}

function tratar(e: unknown): never {
  if (ehViolacaoUnica(e)) throw conflito("Já existe item com este código.");
  throw e;
}

export async function criarItem(ctx: Contexto, entrada: z.input<typeof base>) {
  exigirDono(ctx);
  const d = validar(base, entrada);
  await conferirLinha(ctx, d.linhaId);
  try {
    return await dbDaEmpresa(ctx.empresaId).itemCatalogo.create({ data: { ...d, empresaId: ctx.empresaId } });
  } catch (e) {
    tratar(e);
  }
}

export async function atualizarItem(ctx: Contexto, id: string, entrada: z.input<ReturnType<typeof base.partial>>) {
  exigirDono(ctx);
  const d = validar(base.omit({ tipo: true }).partial(), entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.itemCatalogo.findFirst({ where: { id }, select: { id: true } }))) throw naoEncontrado("Item");
  await conferirLinha(ctx, d.linhaId);
  try {
    return await db.itemCatalogo.update({ where: { id }, data: d });
  } catch (e) {
    tratar(e);
  }
}

export async function listarItens(
  ctx: Contexto,
  { tipo, q, soAtivos, linhaId }: { tipo?: "SERVICO" | "PRODUTO"; q?: string; soAtivos?: boolean; linhaId?: string } = {},
) {
  exigirLeituraCatalogo(ctx);
  return dbDaEmpresa(ctx.empresaId).itemCatalogo.findMany({
    where: {
      tipo,
      linhaId,
      ativo: soAtivos ? true : undefined,
      OR: q ? [{ nome: { contains: q, mode: "insensitive" } }, { codigo: { contains: q, mode: "insensitive" } }] : undefined,
    },
    include: { linha: { select: { nome: true } } },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });
}

export async function obterItem(ctx: Contexto, id: string) {
  exigirLeituraCatalogo(ctx);
  const i = await dbDaEmpresa(ctx.empresaId).itemCatalogo.findFirst({
    where: { id },
    include: { linha: true, materiais: { include: { material: true }, orderBy: { material: { nome: "asc" } } } },
  });
  if (!i) throw naoEncontrado("Item");
  return i;
}

const composicao = z
  .array(z.object({ materialId: z.string().min(1), quantidade: z.number().positive("Quantidade deve ser maior que zero.").max(100000) }))
  .max(50);

/** Substitui os materiais padrão de um serviço. Material precisa ser produto da mesma empresa. */
export async function definirComposicao(ctx: Contexto, servicoId: string, entrada: z.input<typeof composicao>) {
  exigirDono(ctx);
  const lista = validar(composicao, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  const servico = await db.itemCatalogo.findFirst({ where: { id: servicoId, tipo: "SERVICO" }, select: { id: true } });
  if (!servico) throw naoEncontrado("Serviço");
  const ids = [...new Set(lista.map((m) => m.materialId))];
  if (ids.length !== lista.length) throw new ErroDominio("INVALIDO", "O mesmo material aparece mais de uma vez no kit.");
  const produtos = await db.itemCatalogo.count({ where: { id: { in: ids }, tipo: "PRODUTO" } });
  if (produtos !== ids.length) throw new ErroDominio("INVALIDO", "Material deve ser um produto do catálogo.");
  await db.$transaction([
    db.composicaoItem.deleteMany({ where: { servicoId } }),
    db.composicaoItem.createMany({ data: lista.map((m) => ({ ...m, servicoId, empresaId: ctx.empresaId })) }),
  ]);
}
