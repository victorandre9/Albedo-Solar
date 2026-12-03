/** Espelho do enum Perfil do banco, seguro para usar no navegador. */
export const PERFIS = [
  "DONO",
  "GESTOR_COMERCIAL",
  "VENDEDOR_INTERNO",
  "VENDEDOR_EXTERNO",
  "ATENDENTE",
  "TECNICO",
  "ENGENHEIRO",
  "FINANCEIRO",
] as const;

export type Perfil = (typeof PERFIS)[number];

export const ROTULO_PERFIL: Record<Perfil, string> = {
  DONO: "Diretoria",
  GESTOR_COMERCIAL: "Gestor comercial",
  VENDEDOR_INTERNO: "Vendedor interno",
  VENDEDOR_EXTERNO: "Vendedor externo",
  ATENDENTE: "Atendente",
  TECNICO: "Técnico",
  ENGENHEIRO: "Engenheiro",
  FINANCEIRO: "Financeiro",
};
