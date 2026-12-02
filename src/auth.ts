import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { autenticar } from "@/servicos/autenticacao";
import { limiteLogin } from "@/lib/auth/limite";

const credenciais = z.object({
  email: z.string().trim().toLowerCase().email(),
  senha: z.string().min(1).max(200),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, senha: {} },
      async authorize(entrada) {
        const r = credenciais.safeParse(entrada);
        if (!r.success) return null;
        if (!limiteLogin.permitir(r.data.email)) return null;
        const u = await autenticar(r.data.email, r.data.senha);
        if (!u) return null;
        limiteLogin.limpar(r.data.email);
        return { id: u.id, name: u.nome, email: u.email, empresaId: u.empresaId, perfis: u.perfis };
      },
    }),
  ],
});
