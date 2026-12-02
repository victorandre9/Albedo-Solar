import { prisma } from "@/lib/db";
import { conferirSenha, HASH_FALSO } from "@/lib/auth/senha";
import type { Perfil } from "@/lib/perfis";

export type UsuarioAutenticado = {
  id: string;
  nome: string;
  email: string;
  empresaId: string;
  perfis: Perfil[];
};

/** Confere e-mail e senha. Devolve null sem dizer o motivo (não revela se o e-mail existe). */
export async function autenticar(email: string, senha: string): Promise<UsuarioAutenticado | null> {
  const u = await prisma.usuario.findUnique({
    where: { email: email.trim().toLowerCase() },
    include: { empresa: { select: { ativa: true } } },
  });
  const ok = await conferirSenha(senha, u?.senhaHash ?? HASH_FALSO);
  if (!u || !ok || !u.ativo || !u.empresa.ativa) return null;
  await prisma.usuario.update({ where: { id: u.id }, data: { ultimoAcesso: new Date() } });
  return { id: u.id, nome: u.nome, email: u.email, empresaId: u.empresaId, perfis: u.perfis };
}
