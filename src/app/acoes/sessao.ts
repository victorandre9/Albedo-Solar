"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import type { EstadoAcao } from "@/lib/acao";
import { modoDemonstracao, PERFIS_DEMONSTRACAO } from "@/lib/demonstracao";

export async function entrar(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  try {
    await signIn("credentials", {
      email: dados.get("email"),
      senha: dados.get("senha"),
      redirectTo: "/",
    });
    return {};
  } catch (e) {
    if (e instanceof AuthError) {
      return {
        erro: "E-mail ou senha incorretos. Depois de 5 tentativas, espere 15 minutos.",
        quando: Date.now(),
        valores: { email: String(dados.get("email") ?? "") },
      };
    }
    throw e;
  }
}

/** Entrar como um tipo de usuário de exemplo (só no modo demonstração). */
export async function entrarDemonstracao(_: EstadoAcao, dados: FormData): Promise<EstadoAcao> {
  const perfil = PERFIS_DEMONSTRACAO.find((p) => p.chave === dados.get("perfil"));
  if (!modoDemonstracao() || !perfil) return { erro: "Demonstração desligada.", quando: Date.now() };
  if (!process.env.DATABASE_URL) return { erro: "Banco de dados não configurado na Vercel (DATABASE_URL).", quando: Date.now() };
  try {
    await signIn("demonstracao", { perfil: perfil.chave, redirectTo: "/" });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { erro: "Dados de exemplo ainda não carregados. Faça um novo deploy com o banco configurado.", quando: Date.now() };
    throw e;
  }
}

export async function sair() {
  await signOut({ redirectTo: "/entrar" });
}
