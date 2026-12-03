import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirPerfil, type Contexto } from "./contexto";
import { ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";
import { arquivoDaEmpresa } from "./arquivos";

const GEREM = ["ENGENHEIRO"] as const;

const nova = z.object({
  numero: z.string().trim().min(3, "Informe o número da ART.").max(40),
  tipo: z.enum(["OBRA_SERVICO", "MULTIPLA", "CARGO_FUNCAO"]),
  descricao: z.string().trim().min(2, "Descreva.").max(300),
  clienteId: z.string().min(1).optional(),
  projetoId: z.string().min(1).optional(),
  laudoId: z.string().min(1).optional(),
  registradaEm: z.date(),
  valorTaxaCentavos: z.number().int().min(0).max(100_000_000).optional(),
  arquivoId: z.string().min(1).optional(),
});

/** Controle da ART registrada no CREA (o registro em si é feito no site do CREA). */
export async function registrarArt(ctx: Contexto, e: z.input<typeof nova>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(nova, e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (d.clienteId && !(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  if (d.projetoId && !(await db.projeto.findFirst({ where: { id: d.projetoId }, select: { id: true } }))) throw naoEncontrado("Obra");
  if (d.laudoId) {
    const l = await db.laudo.findFirst({ where: { id: d.laudoId }, select: { clienteId: true, artId: true, status: true } });
    if (!l) throw naoEncontrado("Laudo");
    if (l.artId || l.status === "CANCELADO") throw new ErroDominio("INVALIDO", "Laudo cancelado ou já com ART.");
    if (d.clienteId && d.clienteId !== l.clienteId) throw new ErroDominio("INVALIDO", "Laudo é de outro cliente.");
  }
  if (d.arquivoId && !(await arquivoDaEmpresa(ctx, d.arquivoId))) throw new ErroDominio("INVALIDO", "Arquivo não encontrado.");
  const { laudoId, ...dados } = d;
  try {
    return await prisma.$transaction(async (tx) => {
      const art = await tx.art.create({ data: { ...dados, empresaId: ctx.empresaId, responsavelId: ctx.usuarioId } });
      if (laudoId) {
        const r = await tx.laudo.updateMany({ where: { id: laudoId, empresaId: ctx.empresaId, artId: null, status: { not: "CANCELADO" } }, data: { artId: art.id } });
        if (r.count === 0) throw new ErroDominio("CONFLITO", "Laudo já recebeu outra ART.");
      }
      return art;
    });
  } catch (err) {
    if (ehViolacaoUnica(err)) throw new ErroDominio("CONFLITO", "ART com esse número já cadastrada.");
    throw err;
  }
}

export async function baixarArt(ctx: Contexto, id: string, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const r = await dbDaEmpresa(ctx.empresaId).art.updateMany({ where: { id, status: "REGISTRADA", tipo: { not: "CARGO_FUNCAO" } }, data: { status: "BAIXADA", baixadaEm: agora } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "ART já baixada, cancelada ou de cargo e função.");
}

export async function listarArts(ctx: Contexto, f: { status?: "REGISTRADA" | "BAIXADA" | "CANCELADA" } = {}) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.art.findMany({ where: f.status ? { status: f.status } : {}, orderBy: { registradaEm: "desc" }, take: 300 });
  const [clientes, projetos, nomes] = await Promise.all([
    db.cliente.findMany({ where: { id: { in: lista.map((a) => a.clienteId).filter((x): x is string => Boolean(x)) } }, select: { id: true, nome: true } }),
    db.projeto.findMany({ where: { id: { in: lista.map((a) => a.projetoId).filter((x): x is string => Boolean(x)) } }, select: { id: true, numero: true, titulo: true, status: true } }),
    db.usuario.findMany({ where: { id: { in: [...new Set(lista.map((a) => a.responsavelId))] } }, select: { id: true, nome: true } }),
  ]);
  return lista.map((a) => ({
    ...a,
    cliente: clientes.find((c) => c.id === a.clienteId)?.nome ?? null,
    projeto: projetos.find((p) => p.id === a.projetoId) ?? null,
    responsavel: nomes.find((u) => u.id === a.responsavelId)?.nome ?? "—",
  }));
}

/** O que está sem ART: laudos emitidos e obras em andamento sem ART vinculada. */
export async function pendenciasArt(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const comArt = new Set((await db.art.findMany({ where: { projetoId: { not: null }, status: { not: "CANCELADA" } }, select: { projetoId: true } })).map((a) => a.projetoId));
  const [laudos, projetos] = await Promise.all([
    db.laudo.findMany({ where: { status: "EMITIDO", artId: null }, select: { id: true, numero: true, titulo: true }, orderBy: { numero: "desc" }, take: 50 }),
    db.projeto.findMany({ where: { status: { in: ["ATIVO", "PAUSADO"] } }, select: { id: true, numero: true, titulo: true }, orderBy: { numero: "desc" } }),
  ]);
  return { laudos, projetos: projetos.filter((p) => !comArt.has(p.id)) };
}
