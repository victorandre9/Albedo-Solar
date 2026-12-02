import { TEMA_GREENSOL, type Tema } from "./tema";

/**
 * Tema da empresa atual. Na Fase 0 só existe a GreenSol.
 * Na Fase 1 vem do banco, resolvido pelo domínio ou pela sessão.
 */
export function temaDaEmpresaAtual(): Tema {
  return TEMA_GREENSOL;
}
