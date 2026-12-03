import { createHash } from "node:crypto";
import type { NextAuthConfig } from "next-auth";

/**
 * AUTH_SECRET é o certo. Sem ela (protótipo), deriva uma chave da DATABASE_URL,
 * que já é segredo do ambiente. Nada de segredo no código.
 */
function segredo(): string | undefined {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const base = process.env.DATABASE_URL;
  return base ? createHash("sha256").update(`albedo-auth:${base}`).digest("base64url") : undefined;
}

const PUBLICAS = ["/entrar", "/api/auth", "/api/aquecer", "/manifest.webmanifest", "/marcas", "/_next", "/proposta", "/sw.js"];

export function rotaPublica(caminho: string) {
  return PUBLICAS.some((p) => caminho === p || caminho.startsWith(`${p}/`));
}

/** Parte da configuração sem banco, usada pelo proxy. */
export const authConfig = {
  pages: { signIn: "/entrar" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  trustHost: true,
  secret: segredo(),
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const caminho = request.nextUrl.pathname;
      if (rotaPublica(caminho)) return true;
      return Boolean(auth?.user);
    },
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id as string;
        token.empresaId = user.empresaId;
        token.perfis = user.perfis;
        token.nome = user.name ?? "";
      }
      return token;
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.uid,
        nome: token.nome,
        email: token.email ?? "",
        empresaId: token.empresaId,
        perfis: token.perfis,
      };
      return session;
    },
  },
} satisfies NextAuthConfig;
