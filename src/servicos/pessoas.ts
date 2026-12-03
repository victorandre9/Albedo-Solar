import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { somarPrazo } from "@/lib/prazos";
import { temPerfil } from "@/lib/permissoes";
import { exigirDono, exigirPerfil, type Contexto } from "./contexto";
import { ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";
import { arquivoDaEmpresa } from "./arquivos";

const GEREM = ["ENGENHEIRO"] as const;

export const TREINAMENTOS = [
  { valor: "NR10", rotulo: "NR-10", prazo: "treinamento.nr10.validade" },
  { valor: "NR10_SEP", rotulo: "NR-10 SEP", prazo: "treinamento.nr10.validade" },
  { valor: "NR35", rotulo: "NR-35", prazo: "treinamento.nr35.validade" },
  { valor: "OUTRO", rotulo: "Outro", prazo: null },
] as const;
export const rotuloTreinamento = (t: string) => TREINAMENTOS.find((x) => x.valor === t)?.rotulo ?? t;

function exigirVer(ctx: Contexto, usuarioId: string) {
  if (usuarioId !== ctx.usuarioId && !temPerfil(ctx.perfis, "DONO", ...GEREM)) throw new ErroDominio("PROIBIDO", "Sem acesso aos dados desta pessoa.");
}

async function pessoa(empresaId: string, id: string) {
  const u = await dbDaEmpresa(empresaId).usuario.findFirst({ where: { id }, select: { id: true, nome: true } });
  if (!u) throw new ErroDominio("INVALIDO", "Pessoa inválida.");
  return u;
}

// ---------- Treinamentos ----------

const treino = z.object({
  usuarioId: z.string().min(1),
  tipo: z.enum(["NR10", "NR10_SEP", "NR35", "OUTRO"]),
  descricao: z.string().trim().max(120).optional(),
  realizadoEm: z.date(),
  validoAte: z.date().optional(),
  entidade: z.string().trim().max(120).optional(),
  certificadoId: z.string().min(1).optional(),
}).refine((t) => t.tipo !== "OUTRO" || (t.descricao ?? "").length >= 2, { message: "Diga qual treinamento.", path: ["descricao"] })
  .refine((t) => t.tipo !== "OUTRO" || t.validoAte, { message: "Informe a validade.", path: ["validoAte"] });

/** Validade padrão vem do prazo configurável da empresa (reciclagem). */
export async function registrarTreinamento(ctx: Contexto, e: z.input<typeof treino>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(treino, e);
  if (d.usuarioId === ctx.usuarioId && !ctx.perfis.includes("DONO")) throw new ErroDominio("PROIBIDO", "Outra pessoa da gestão registra o seu treinamento.");
  if (d.realizadoEm > new Date()) throw new ErroDominio("INVALIDO", "Data do curso no futuro.");
  await pessoa(ctx.empresaId, d.usuarioId);
  if (d.certificadoId && !(await arquivoDaEmpresa(ctx, d.certificadoId))) throw new ErroDominio("INVALIDO", "Certificado não encontrado.");
  let validoAte = d.validoAte;
  if (!validoAte) {
    const chave = TREINAMENTOS.find((t) => t.valor === d.tipo)!.prazo!;
    const p = await dbDaEmpresa(ctx.empresaId).prazo.findFirst({ where: { chave } });
    validoAte = somarPrazo(d.realizadoEm, p ?? { valor: 2, unidade: "ANOS" });
  }
  if (validoAte.getTime() - d.realizadoEm.getTime() > 10 * 366 * 86_400_000) throw new ErroDominio("INVALIDO", "Validade acima de 10 anos.");
  if (validoAte <= d.realizadoEm) throw new ErroDominio("INVALIDO", "Validade precisa ser depois da data do curso.");
  return dbDaEmpresa(ctx.empresaId).treinamento.create({ data: { ...d, validoAte, empresaId: ctx.empresaId, registradoPor: ctx.usuarioId } });
}

export async function treinamentosDe(ctx: Contexto, usuarioId: string) {
  exigirVer(ctx, usuarioId);
  return dbDaEmpresa(ctx.empresaId).treinamento.findMany({ where: { usuarioId }, orderBy: { validoAte: "desc" } });
}

/** Treinamentos exigidos que faltam a cada pessoa na data (uma consulta para todos). NR-10 SEP inclui o básico. */
export async function faltandoParaCampo(empresaId: string, usuarioIds: string[], quando = new Date()): Promise<Record<string, string[]>> {
  const db = dbDaEmpresa(empresaId);
  const emp = await db.empresa.findFirst({ select: { treinamentosEscala: true } });
  const exigidos = emp?.treinamentosEscala ?? [];
  const validos = exigidos.length === 0 || usuarioIds.length === 0 ? [] : await db.treinamento.findMany({
    where: { usuarioId: { in: usuarioIds }, tipo: { in: [...exigidos, "NR10_SEP"] }, realizadoEm: { lte: quando }, validoAte: { gte: quando } },
    select: { tipo: true, usuarioId: true },
  });
  return Object.fromEntries(usuarioIds.map((id) => {
    const tem = new Set(validos.filter((v) => v.usuarioId === id).map((v) => v.tipo));
    return [id, exigidos.filter((t) => !tem.has(t) && !(t === "NR10" && tem.has("NR10_SEP"))).map(rotuloTreinamento)];
  }));
}

/** Pode ir a campo (escala e despacho)? Depende dos treinamentos que a empresa exige. */
export async function aptoParaCampo(empresaId: string, usuarioId: string, quando = new Date()) {
  const faltando = (await faltandoParaCampo(empresaId, [usuarioId], quando))[usuarioId];
  return { apto: faltando.length === 0, faltando };
}

/** Lança erro legível quando o técnico não pode ir a campo. */
export async function exigirAptoParaCampo(empresaId: string, usuarioId: string, quando = new Date()) {
  const a = await aptoParaCampo(empresaId, usuarioId, quando);
  if (!a.apto) {
    const u = await dbDaEmpresa(empresaId).usuario.findFirst({ where: { id: usuarioId }, select: { nome: true } });
    throw new ErroDominio("INVALIDO", `${u?.nome ?? "Técnico"} está sem ${a.faltando.join(" e ")} válida. Registre o treinamento em Pessoas.`);
  }
}

// ---------- EPI ----------

const tipoEpi = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  ca: z.string().trim().max(20).optional(),
  validadeCA: z.date().optional(),
  trocaDias: z.number().int().min(1).max(3650).optional(),
});

export async function cadastrarTipoEpi(ctx: Contexto, e: z.input<typeof tipoEpi>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(tipoEpi, e);
  try {
    return await dbDaEmpresa(ctx.empresaId).tipoEpi.create({ data: { ...d, empresaId: ctx.empresaId } });
  } catch (err) {
    if (ehViolacaoUnica(err)) throw new ErroDominio("CONFLITO", "Já existe um EPI com esse nome.");
    throw err;
  }
}

export async function listarTiposEpi(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).tipoEpi.findMany({ where: { ativo: true }, orderBy: { nome: "asc" } });
}

const entrega = z.object({ tipoEpiId: z.string().min(1), usuarioId: z.string().min(1), quantidade: z.number().int().min(1).max(100), assinaturaId: z.string().min(1).optional() });

/** Entrega (ou troca): a anterior do mesmo EPI fica como substituída. Troca prevista = menor entre vida útil e validade do CA. */
export async function entregarEpi(ctx: Contexto, e: z.input<typeof entrega>, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM, "ATENDENTE");
  const d = validar(entrega, e);
  if (d.usuarioId === ctx.usuarioId && !ctx.perfis.includes("DONO")) throw new ErroDominio("PROIBIDO", "Outra pessoa registra a entrega do seu EPI.");
  const db = dbDaEmpresa(ctx.empresaId);
  const t = await db.tipoEpi.findFirst({ where: { id: d.tipoEpiId, ativo: true } });
  if (!t) throw naoEncontrado("EPI");
  await pessoa(ctx.empresaId, d.usuarioId);
  if (t.validadeCA && t.validadeCA < agora) throw new ErroDominio("INVALIDO", "CA deste EPI está vencido. Atualize o cadastro antes de entregar.");
  if (d.assinaturaId && !(await arquivoDaEmpresa(ctx, d.assinaturaId))) throw new ErroDominio("INVALIDO", "Assinatura não encontrada.");
  const datas = [t.trocaDias ? new Date(agora.getTime() + t.trocaDias * 86_400_000) : null, t.validadeCA].filter((x): x is Date => Boolean(x));
  const trocarAte = datas.length ? new Date(Math.min(...datas.map((x) => x.getTime()))) : null;
  return prisma.$transaction(async (tx) => {
    await tx.entregaEpi.updateMany({ where: { empresaId: ctx.empresaId, usuarioId: d.usuarioId, tipoEpiId: t.id, devolvidoEm: null }, data: { devolvidoEm: agora, motivoTroca: "Substituído por nova entrega" } });
    return tx.entregaEpi.create({ data: { ...d, empresaId: ctx.empresaId, entregueEm: agora, trocarAte, entreguePor: ctx.usuarioId } });
  });
}

export async function episDe(ctx: Contexto, usuarioId: string) {
  exigirVer(ctx, usuarioId);
  return dbDaEmpresa(ctx.empresaId).entregaEpi.findMany({ where: { usuarioId, devolvidoEm: null }, include: { tipo: true }, orderBy: { entregueEm: "desc" } });
}

// ---------- Equipe ----------

export async function definirCustoHora(ctx: Contexto, usuarioId: string, centavos: number | null) {
  exigirDono(ctx);
  const v = validar(z.number().int().min(0).max(1_000_000).nullable(), centavos);
  const r = await dbDaEmpresa(ctx.empresaId).usuario.updateMany({ where: { id: usuarioId }, data: { custoHoraCentavos: v } });
  if (r.count === 0) throw naoEncontrado("Pessoa");
}

const config = z.object({
  jornadaDiariaMin: z.number().int().min(60).max(720),
  percHoraExtra: z.number().int().min(0).max(200),
  treinamentosEscala: z.array(z.enum(["NR10", "NR10_SEP", "NR35"])).max(3),
});

export async function configurarPessoas(ctx: Contexto, e: z.input<typeof config>) {
  exigirDono(ctx);
  const d = validar(config, e);
  await prisma.empresa.updateMany({ where: { id: ctx.empresaId }, data: d });
}

/** Quadro da equipe de campo: treinamentos, EPI vencendo e aptidão para escala. */
export async function situacaoEquipe(ctx: Contexto, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  return quadroEquipe(ctx.empresaId, agora);
}

/** Quadro sem checagem de perfil (uso interno: indicadores do dono). */
export async function quadroEquipe(empresaId: string, agora = new Date()) {
  const ctx = { empresaId };
  const db = dbDaEmpresa(ctx.empresaId);
  const aviso = await db.prazo.findFirst({ where: { chave: "epi.aviso" } });
  const limiteEpi = somarPrazo(agora, aviso ?? { valor: 30, unidade: "DIAS" });
  const tecnicos = await db.usuario.findMany({ where: { ativo: true, perfis: { has: "TECNICO" } }, select: { id: true, nome: true, custoHoraCentavos: true }, orderBy: { nome: "asc" } });
  const ids = tecnicos.map((t) => t.id);
  const [treinos, entregas] = await Promise.all([
    db.treinamento.findMany({ where: { usuarioId: { in: ids } }, orderBy: { validoAte: "desc" } }),
    db.entregaEpi.findMany({ where: { usuarioId: { in: ids }, devolvidoEm: null }, include: { tipo: { select: { nome: true } } } }),
  ]);
  const faltam = await faltandoParaCampo(ctx.empresaId, ids, agora);
  return tecnicos.map((t) => {
    const meus = treinos.filter((x) => x.usuarioId === t.id);
    const ultimos = [...new Map([...meus].reverse().map((x) => [x.tipo, x])).values()]; // fica o de maior validade por tipo
    return {
      ...t,
      treinamentos: ultimos,
      treinamentoVencendo: ultimos.filter((x) => x.validoAte <= limiteEpi),
      epiVencendo: entregas.filter((x) => x.usuarioId === t.id && x.trocarAte && x.trocarAte <= limiteEpi),
      apto: faltam[t.id].length === 0,
      faltando: faltam[t.id],
    };
  });
}
