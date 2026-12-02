import { ROTULO_PERFIL, type Perfil } from "./perfis";

export function papel(perfis: readonly Perfil[]): string {
  return perfis.map((p) => ROTULO_PERFIL[p]).join(" · ");
}
