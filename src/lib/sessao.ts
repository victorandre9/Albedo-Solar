import "server-only";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { podeAcessarModulo } from "./permissoes";
import type { Contexto } from "@/servicos/contexto";

/** Camada de acesso: quem está logado. Sem sessão, vai para o login. */
export async function obterContexto(): Promise<Contexto> {
  const sessao = await auth();
  const u = sessao?.user;
  if (!u?.id || !u.empresaId) redirect("/entrar");
  return { usuarioId: u.id, empresaId: u.empresaId, perfis: u.perfis, nome: u.nome };
}

/** Exige acesso ao módulo; sem permissão, responde 404 (não revela que existe). */
export async function exigirModulo(slug: string): Promise<Contexto> {
  const ctx = await obterContexto();
  if (!podeAcessarModulo(ctx.perfis, slug)) notFound();
  return ctx;
}
