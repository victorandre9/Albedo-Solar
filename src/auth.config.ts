import type { NextAuthConfig } from "next-auth";

const PUBLICAS = ["/entrar", "/api/auth", "/manifest.webmanifest", "/marcas", "/_next", "/proposta", "/sw.js"];

export function rotaPublica(caminho: string) {
  return PUBLICAS.some((p) => caminho === p || caminho.startsWith(`${p}/`));
}

/** Parte da configuração sem banco, usada pelo proxy. */
export const authConfig = {
  pages: { signIn: "/entrar" },
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  trustHost: true,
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
