import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { gerarCodigo } from "@/lib/codigo";
import { exigirDono, exigirPerfil, type Contexto } from "./contexto";
import { ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";

const GEREM = ["FINANCEIRO", "ENGENHEIRO"] as const;

const novo = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  categoria: z.string().trim().max(60).optional(),
  local: z.string().trim().max(120).optional(),
  responsavelId: z.string().min(1).optional(),
  valorAquisicaoCentavos: z.number().int().min(0).max(2_147_483_647).optional(),
  dataAquisicao: z.date().optional(),
});

export async function cadastrarBem(ctx: Contexto, e: z.input<typeof novo>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(novo, e);
  if (d.responsavelId && !(await dbDaEmpresa(ctx.empresaId).usuario.findFirst({ where: { id: d.responsavelId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Responsável inválido.");
  for (let i = 0; i < 5; i++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const b = await tx.bem.create({ data: { ...d, empresaId: ctx.empresaId, codigo: gerarCodigo() } });
        await tx.eventoBem.create({ data: { empresaId: ctx.empresaId, bemId: b.id, tipo: "CADASTRO", detalhe: `Cadastrado${d.local ? ` em ${d.local}` : ""}`, usuarioId: ctx.usuarioId } });
        return b;
      });
    } catch (err) {
      if (!ehViolacaoUnica(err)) throw err;
    }
  }
  throw new ErroDominio("INVALIDO", "Não foi possível gerar o código. Tente novamente.");
}

async function ativo(ctx: Contexto, id: string) {
  const b = await dbDaEmpresa(ctx.empresaId).bem.findFirst({ where: { id } });
  if (!b) throw naoEncontrado("Bem");
  if (b.situacao !== "ATIVO") throw new ErroDominio("INVALIDO", "Bem baixado ou com baixa em análise.");
  return b;
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Escreve só se o bem continua ATIVO (evita corrida com baixa). */
async function mudarSeAtivo(tx: Tx, ctx: Contexto, id: string, data: { responsavelId?: string | null; local?: string; situacao?: "BAIXA_SOLICITADA" }) {
  const r = await tx.bem.updateMany({ where: { id, empresaId: ctx.empresaId, situacao: "ATIVO" }, data });
  if (r.count === 0) throw new ErroDominio("CONFLITO", "O bem mudou de situação. Recarregue a página.");
}

export async function transferirBem(ctx: Contexto, id: string, e: { responsavelId?: string | null; local?: string; detalhe?: string }) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(z.object({ responsavelId: z.string().min(1).nullable().optional(), local: z.string().trim().max(120).optional(), detalhe: z.string().trim().max(300).optional() }), e);
  await ativo(ctx, id);
  const db = dbDaEmpresa(ctx.empresaId);
  let quem = "";
  if (d.responsavelId) {
    const u = await db.usuario.findFirst({ where: { id: d.responsavelId }, select: { nome: true } });
    if (!u) throw new ErroDominio("INVALIDO", "Responsável inválido.");
    quem = u.nome;
  }
  await prisma.$transaction(async (tx) => {
    await mudarSeAtivo(tx, ctx, id, { responsavelId: d.responsavelId, local: d.local });
    await tx.eventoBem.create({ data: { empresaId: ctx.empresaId, bemId: id, tipo: "TRANSFERENCIA", detalhe: [quem && `Para ${quem}`, d.local && `local ${d.local}`, d.detalhe].filter(Boolean).join(" · ") || "Transferência", usuarioId: ctx.usuarioId } });
  });
}

export async function manutencaoBem(ctx: Contexto, id: string, e: { detalhe: string; valorCentavos?: number }) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(z.object({ detalhe: z.string().trim().min(3, "Descreva.").max(300), valorCentavos: z.number().int().min(0).max(2_147_483_647).optional() }), e);
  await ativo(ctx, id);
  await dbDaEmpresa(ctx.empresaId).eventoBem.create({ data: { empresaId: ctx.empresaId, bemId: id, tipo: "MANUTENCAO", detalhe: d.detalhe, valorCentavos: d.valorCentavos, usuarioId: ctx.usuarioId } });
}

export async function solicitarBaixa(ctx: Contexto, id: string, e: { motivo: "VENDA" | "PERDA" | "SUCATA"; detalhe: string }) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(z.object({ motivo: z.enum(["VENDA", "PERDA", "SUCATA"]), detalhe: z.string().trim().min(3, "Explique.").max(300) }), e);
  await ativo(ctx, id);
  await prisma.$transaction(async (tx) => {
    await mudarSeAtivo(tx, ctx, id, { situacao: "BAIXA_SOLICITADA" });
    await tx.eventoBem.create({ data: { empresaId: ctx.empresaId, bemId: id, tipo: "BAIXA_SOLICITADA", detalhe: `${d.motivo === "VENDA" ? "Venda" : d.motivo === "PERDA" ? "Perda" : "Sucata"}: ${d.detalhe}`, usuarioId: ctx.usuarioId } });
  });
}

/** Baixa só com aprovação do dono. */
export async function decidirBaixa(ctx: Contexto, id: string, aprovar: boolean) {
  exigirDono(ctx);
  const r = await dbDaEmpresa(ctx.empresaId).bem.updateMany({ where: { id, situacao: "BAIXA_SOLICITADA" }, data: { situacao: aprovar ? "BAIXADO" : "ATIVO" } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Não há baixa pendente.");
  await dbDaEmpresa(ctx.empresaId).eventoBem.create({ data: { empresaId: ctx.empresaId, bemId: id, tipo: aprovar ? "BAIXA_APROVADA" : "BAIXA_RECUSADA", detalhe: aprovar ? "Baixa aprovada" : "Baixa recusada", usuarioId: ctx.usuarioId } });
}

export async function obterBem(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const b = await db.bem.findFirst({ where: { id }, include: { eventos: { orderBy: { em: "asc" } } } });
  if (!b) throw naoEncontrado("Bem");
  const ids = [...new Set([b.responsavelId, ...b.eventos.map((e) => e.usuarioId)].filter((x): x is string => Boolean(x)))];
  const nomes = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return { ...b, nomes };
}

export async function listarBens(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).bem.findMany({ orderBy: [{ situacao: "asc" }, { nome: "asc" }] });
}
