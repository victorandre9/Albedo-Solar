import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { gerarCodigo } from "@/lib/codigo";
import { exigirPerfil, type Contexto } from "./contexto";
import { ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";
import { arquivoDaEmpresa } from "./arquivos";
import { temPerfil } from "@/lib/permissoes";
import { diasDoPrazo } from "./configuracao";

const GEREM = ["ENGENHEIRO", "ATENDENTE"] as const;

const nova = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  tipo: z.enum(["FERRAMENTA", "INSTRUMENTO"]),
  numeroSerie: z.string().trim().max(60).optional(),
  calibravel: z.boolean().optional(),
  observacoes: z.string().trim().max(500).optional(),
});

/** Cria com código curto para a etiqueta QR (tenta de novo se colidir). */
export async function cadastrarFerramenta(ctx: Contexto, e: z.input<typeof nova>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(nova, e);
  for (let i = 0; i < 5; i++) {
    try {
      return await dbDaEmpresa(ctx.empresaId).ferramenta.create({ data: { ...d, empresaId: ctx.empresaId, codigo: gerarCodigo() } });
    } catch (err) {
      if (!ehViolacaoUnica(err)) throw err;
    }
  }
  throw new ErroDominio("INVALIDO", "Não foi possível gerar o código. Tente novamente.");
}

/** Resolve o código da etiqueta (ferramenta ou bem do patrimônio). */
export async function porCodigo(ctx: Contexto, codigo: string): Promise<{ tipo: "FERRAMENTA" | "BEM"; id: string } | null> {
  const c = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(c)) return null;
  const db = dbDaEmpresa(ctx.empresaId);
  const f = await db.ferramenta.findFirst({ where: { codigo: c }, select: { id: true } });
  if (f) return { tipo: "FERRAMENTA", id: f.id };
  const b = await db.bem.findFirst({ where: { codigo: c }, select: { id: true } });
  return b ? { tipo: "BEM", id: b.id } : null;
}

export async function obterFerramenta(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const f = await db.ferramenta.findFirst({ where: { id }, include: { cautelas: { orderBy: { retiradaEm: "desc" }, take: 20 } } });
  if (!f) throw naoEncontrado("Ferramenta");
  const calibracoes = await db.calibracao.findMany({ where: { ferramentaId: id }, orderBy: { em: "desc" }, take: 10 });
  const ids = [...new Set([f.responsavelId, ...f.cautelas.map((c) => c.tecnicoId)].filter((x): x is string => Boolean(x)))];
  const nomes = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: ids } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return { ...f, calibracoes, nomes };
}

export async function listarFerramentas(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.ferramenta.findMany({ where: { estado: { not: "BAIXADO" } }, orderBy: { nome: "asc" } });
  const nomes = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: lista.map((f) => f.responsavelId).filter((x): x is string => Boolean(x)) } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return lista.map((f) => ({ ...f, comQuem: f.responsavelId ? nomes[f.responsavelId] : null }));
}

export async function retirarFerramenta(ctx: Contexto, id: string, e: { assinaturaId?: string }, agora = new Date()) {
  exigirPerfil(ctx, "TECNICO", "ENGENHEIRO");
  const db = dbDaEmpresa(ctx.empresaId);
  const f = await db.ferramenta.findFirst({ where: { id } });
  if (!f) throw naoEncontrado("Ferramenta");
  if (f.estado !== "BOM") throw new ErroDominio("INVALIDO", `Não pode ser retirada: está ${f.estado === "AVARIADO" ? "avariada" : f.estado === "MANUTENCAO" ? "em manutenção" : "indisponível"}.`);
  if (f.responsavelId) {
    const quem = await db.usuario.findFirst({ where: { id: f.responsavelId }, select: { nome: true } });
    throw new ErroDominio("INVALIDO", `Está com ${quem?.nome ?? "outra pessoa"}. Peça a devolução antes.`);
  }
  if (e.assinaturaId && !(await arquivoDaEmpresa(ctx, e.assinaturaId))) throw new ErroDominio("INVALIDO", "Assinatura não encontrada.");
  await prisma.$transaction(async (tx) => {
    const r = await tx.ferramenta.updateMany({ where: { id, empresaId: ctx.empresaId, responsavelId: null, estado: "BOM" }, data: { responsavelId: ctx.usuarioId } });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "Esta ferramenta acabou de ser retirada por outra pessoa.");
    await tx.cautelaFerramenta.create({ data: { empresaId: ctx.empresaId, ferramentaId: id, tecnicoId: ctx.usuarioId, retiradaEm: agora, assinaturaId: e.assinaturaId } });
  });
}

const devolucao = z
  .object({ estado: z.enum(["BOM", "AVARIADO", "PERDIDO"]), ocorrencia: z.string().trim().max(500).optional() })
  .refine((d) => d.estado === "BOM" || (d.ocorrencia ?? "").length >= 3, { message: "Descreva o que aconteceu.", path: ["ocorrencia"] });

/** Devolve; avaria ou perda fica registrada na cautela de quem estava com ela. Escritório pode registrar por ele. */
export async function devolverFerramenta(ctx: Contexto, id: string, e: z.input<typeof devolucao>, agora = new Date()) {
  const d = validar(devolucao, e);
  const db = dbDaEmpresa(ctx.empresaId);
  const escritorio = temPerfil(ctx.perfis, "DONO", ...GEREM);
  const cautela = await db.cautelaFerramenta.findFirst({ where: { ferramentaId: id, devolvidaEm: null, ...(escritorio ? {} : { tecnicoId: ctx.usuarioId }) } });
  if (!cautela) throw new ErroDominio("INVALIDO", "Esta ferramenta não está com você.");
  await prisma.$transaction(async (tx) => {
    const c = await tx.cautelaFerramenta.updateMany({ where: { id: cautela.id, empresaId: ctx.empresaId, devolvidaEm: null }, data: { devolvidaEm: agora, estadoDevolucao: d.estado, ocorrencia: d.ocorrencia } });
    if (c.count === 0) throw new ErroDominio("CONFLITO", "Devolução já registrada.");
    await tx.ferramenta.updateMany({ where: { id, empresaId: ctx.empresaId, responsavelId: cautela.tecnicoId }, data: { responsavelId: null, estado: d.estado } });
  });
}

export async function minhasFerramentas(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).ferramenta.findMany({ where: { responsavelId: ctx.usuarioId }, orderBy: { nome: "asc" } });
}

export async function alterarEstado(ctx: Contexto, id: string, estado: "BOM" | "AVARIADO" | "MANUTENCAO" | "PERDIDO" | "BAIXADO") {
  exigirPerfil(ctx, ...GEREM);
  const v = validar(z.enum(["BOM", "AVARIADO", "MANUTENCAO", "PERDIDO", "BAIXADO"]), estado);
  const r = await dbDaEmpresa(ctx.empresaId).ferramenta.updateMany({ where: { id, responsavelId: null }, data: { estado: v } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Receba a devolução antes de mudar o estado.");
}

const calibracao = z.object({ em: z.date(), validaAte: z.date(), certificado: z.string().trim().max(60).optional(), laboratorio: z.string().trim().max(120).optional() })
  .refine((c) => c.validaAte > c.em, "A validade precisa ser depois da data da calibração.");

export async function registrarCalibracao(ctx: Contexto, id: string, e: z.input<typeof calibracao>) {
  exigirPerfil(ctx, "ENGENHEIRO");
  const d = validar(calibracao, e);
  const db = dbDaEmpresa(ctx.empresaId);
  const f = await db.ferramenta.findFirst({ where: { id } });
  if (!f) throw naoEncontrado("Instrumento");
  await prisma.$transaction([
    prisma.calibracao.create({ data: { ...d, empresaId: ctx.empresaId, ferramentaId: id, registradoPor: ctx.usuarioId } }),
    // Calibração antiga lançada depois não reduz a validade atual.
    ...(f.calibracaoValidaAte && f.calibracaoValidaAte > d.validaAte ? [] : [prisma.ferramenta.update({ where: { id }, data: { calibravel: true, calibracaoValidaAte: d.validaAte, certificado: d.certificado } })]),
  ]);
}

/** Instrumento pode ser usado em laudo na data? (calibração em dia e em bom estado) */
export async function instrumentoValido(ctx: Contexto, id: string, quando = new Date()) {
  const f = await dbDaEmpresa(ctx.empresaId).ferramenta.findFirst({ where: { id } });
  return Boolean(f && f.estado === "BOM" && (!f.calibravel || (f.calibracaoValidaAte && f.calibracaoValidaAte >= quando)));
}

/** Calibrações vencendo no prazo de aviso da empresa (ou vencidas) e itens com ocorrência sem resolver. */
export async function alertasFerramentas(ctx: Contexto, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  const limite = new Date(agora.getTime() + (await diasDoPrazo(ctx.empresaId, "alerta.vencimento")) * 86_400_000);
  const [calibracaoVencendo, problemas] = await Promise.all([
    db.ferramenta.findMany({ where: { calibravel: true, estado: { not: "BAIXADO" }, OR: [{ calibracaoValidaAte: null }, { calibracaoValidaAte: { lte: limite } }] }, orderBy: { calibracaoValidaAte: "asc" } }),
    db.ferramenta.findMany({ where: { estado: { in: ["AVARIADO", "PERDIDO"] } } }),
  ]);
  return { calibracaoVencendo, problemas };
}
