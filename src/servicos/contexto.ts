import type { Perfil } from "@/lib/perfis";
import { temPerfil } from "@/lib/permissoes";
import { proibido } from "./erros";

/** Quem está agindo. Todo serviço recebe isto; nunca confie em empresaId vindo do formulário. */
export type Contexto = {
  usuarioId: string;
  empresaId: string;
  perfis: Perfil[];
  nome: string;
};

export function exigirPerfil(ctx: Contexto, ...aceitos: Perfil[]) {
  if (ctx.perfis.includes("DONO")) return;
  if (!temPerfil(ctx.perfis, ...aceitos)) throw proibido();
}

export function exigirDono(ctx: Contexto) {
  if (!ctx.perfis.includes("DONO")) throw proibido("Ação exclusiva da diretoria.");
}
