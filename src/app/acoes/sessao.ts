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
  const senha = process.env.SEED_SENHA_PADRAO;
  if (!modoDemonstracao() || !perfil || !senha) return { erro: "Demonstração desligada.", quando: Date.now() };
  try {
    await signIn("credentials", { email: perfil.email, senha, redirectTo: "/" });
    return {};
  } catch (e) {
    if (e instanceof AuthError) return { erro: "Usuário de exemplo não encontrado. Rode os dados de exemplo.", quando: Date.now() };
    throw e;
  }
}

export async function sair() {
  await signOut({ redirectTo: "/entrar" });
}
