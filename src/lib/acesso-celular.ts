import "server-only";
import { notFound } from "next/navigation";
import type { Perfil } from "./perfis";
import { obterContexto } from "./sessao";
import { temPerfil } from "./permissoes";

/** App do técnico e do vendedor externo: exige o perfil (dono e gestores também entram para acompanhar). */
export async function exigirApp(app: "tecnico" | "vendedor") {
  const ctx = await obterContexto();
  const aceitos: Perfil[] = app === "tecnico" ? ["TECNICO", "DONO", "ENGENHEIRO"] : ["VENDEDOR_EXTERNO", "DONO", "GESTOR_COMERCIAL"];
  if (!temPerfil(ctx.perfis, ...aceitos)) notFound();
  return ctx;
}
