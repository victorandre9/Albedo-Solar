import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

const { auth } = NextAuth(authConfig);

/** Bloqueia rotas sem login antes de renderizar (a checagem de perfil fica em cada página). */
export default auth;

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|marcas/).*)"],
};
