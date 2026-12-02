import { prisma } from "@/lib/db";
import { conferirSenha, gerarHashSenha, HASH_FALSO, precisaRehash } from "@/lib/auth/senha";
import type { Perfil } from "@/lib/perfis";
import type { Contexto } from "./contexto";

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
  const senhaHash = precisaRehash(u.senhaHash) ? await gerarHashSenha(senha) : undefined;
  await prisma.usuario.update({ where: { id: u.id }, data: { ultimoAcesso: new Date(), senhaHash } });
  return { id: u.id, nome: u.nome, email: u.email, empresaId: u.empresaId, perfis: u.perfis };
}

/**
 * Contexto atual do usuário lido do banco a cada requisição: perfis, ativo e empresa ativa
 * valem na hora (o token só guarda o id).
 */
export async function carregarContexto(usuarioId: string): Promise<Contexto | null> {
  if (!usuarioId) return null;
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { id: true, nome: true, empresaId: true, perfis: true, ativo: true, empresa: { select: { ativa: true } } },
  });
  if (!u || !u.ativo || !u.empresa.ativa) return null;
  return { usuarioId: u.id, empresaId: u.empresaId, perfis: u.perfis, nome: u.nome };
}
