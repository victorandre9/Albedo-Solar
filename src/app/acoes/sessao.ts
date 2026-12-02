"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import type { EstadoAcao } from "@/lib/acao";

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

export async function sair() {
  await signOut({ redirectTo: "/entrar" });
}
