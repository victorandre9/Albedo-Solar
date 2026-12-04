import { ESTILOS, type Estilo } from "./tema";

/** Preferência de visual da pessoa, guardada no aparelho. Sem ela vale o padrão da empresa. */
export const COOKIE_ESTILO = "albedo-estilo";

export function lerPreferencia(valor: string | undefined | null): Estilo | null {
  return ESTILOS.includes(valor as Estilo) ? (valor as Estilo) : null;
}

export function resolverEstilo(preferencia: string | undefined | null, daEmpresa: Estilo): Estilo {
  return lerPreferencia(preferencia) ?? daEmpresa;
}
