import { z } from "zod";
import { dbDaEmpresa } from "@/lib/db";
import { gerarHashSenha } from "@/lib/auth/senha";
import { PERFIS } from "@/lib/perfis";
import { exigirDono, type Contexto } from "./contexto";
import { conflito, ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";

const perfis = z.array(z.enum(PERFIS)).min(1, "Escolha pelo menos um perfil.");

const novo = z.object({
  nome: z.string().trim().min(2, "Informe o nome."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  senha: z.string().min(10, "A senha precisa de pelo menos 10 caracteres."),
  perfis,
  telefone: z.string().trim().max(30).optional(),
  regiao: z.string().trim().max(60).optional(),
});

const alteracao = z.object({
  nome: z.string().trim().min(2).optional(),
  perfis: perfis.optional(),
  ativo: z.boolean().optional(),
  telefone: z.string().trim().max(30).optional(),
  regiao: z.string().trim().max(60).optional(),
});

const PUBLICO = { id: true, nome: true, email: true, perfis: true, ativo: true, telefone: true, regiao: true, ultimoAcesso: true } as const;

export async function listarUsuarios(ctx: Contexto) {
  exigirDono(ctx);
  return dbDaEmpresa(ctx.empresaId).usuario.findMany({ select: PUBLICO, orderBy: { nome: "asc" } });
}

/** Lista curta para escolher responsável/vendedor/técnico (qualquer perfil logado pode ver). */
export async function listarEquipe(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).usuario.findMany({
    where: { ativo: true },
    select: { id: true, nome: true, perfis: true, regiao: true },
    orderBy: { nome: "asc" },
  });
}

export async function criarUsuario(ctx: Contexto, entrada: z.input<typeof novo>) {
  exigirDono(ctx);
  const { senha, ...d } = validar(novo, entrada);
  try {
    return await dbDaEmpresa(ctx.empresaId).usuario.create({
      data: { ...d, empresaId: ctx.empresaId, senhaHash: await gerarHashSenha(senha) },
      select: PUBLICO,
    });
  } catch (e) {
    if (ehViolacaoUnica(e)) throw conflito("Já existe usuário com esse e-mail.");
    throw e;
  }
}

export async function atualizarUsuario(ctx: Contexto, id: string, entrada: z.input<typeof alteracao>) {
  exigirDono(ctx);
  const d = validar(alteracao, entrada);
  if (id === ctx.usuarioId && (d.ativo === false || (d.perfis && !d.perfis.includes("DONO")))) {
    throw new ErroDominio("INVALIDO", "Você não pode tirar o próprio acesso de dono.");
  }
  const db = dbDaEmpresa(ctx.empresaId);
  const existe = await db.usuario.findFirst({ where: { id }, select: { id: true } });
  if (!existe) throw naoEncontrado("Usuário");
  return db.usuario.update({ where: { id }, data: d, select: PUBLICO });
}

export async function redefinirSenha(ctx: Contexto, id: string, senha: string) {
  exigirDono(ctx);
  const s = validar(z.string().min(10, "A senha precisa de pelo menos 10 caracteres."), senha);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.usuario.findFirst({ where: { id }, select: { id: true } }))) throw naoEncontrado("Usuário");
  await db.usuario.update({ where: { id }, data: { senhaHash: await gerarHashSenha(s) } });
}
