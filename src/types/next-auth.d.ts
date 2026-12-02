import type { Perfil } from "@/lib/perfis";

declare module "next-auth" {
  interface User {
    empresaId: string;
    perfis: Perfil[];
  }
  interface Session {
    user: { id: string; nome: string; email: string; empresaId: string; perfis: Perfil[] };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid: string;
    empresaId: string;
    perfis: Perfil[];
    nome: string;
  }
}
