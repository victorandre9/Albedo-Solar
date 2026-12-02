import type { Perfil } from "./perfis";
import { temPerfil } from "./permissoes";

export const podeEditarClientes = (p: readonly Perfil[]) =>
  temPerfil(p, "DONO", "GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ATENDENTE", "ENGENHEIRO");

export const podeEditarCatalogo = (p: readonly Perfil[]) => temPerfil(p, "DONO");
