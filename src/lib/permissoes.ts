import { MENU_COMPUTADOR } from "./navegacao";
import type { Perfil } from "./perfis";

/** Quem vê cada módulo do computador. Dono vê tudo. */
const ACESSO: Record<string, Perfil[]> = {
  painel: ["FINANCEIRO", "GESTOR_COMERCIAL"],
  atendimento: ["ATENDENTE", "VENDEDOR_INTERNO", "GESTOR_COMERCIAL", "ENGENHEIRO"],
  comercial: ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "FINANCEIRO"],
  "ordens-de-servico": ["ATENDENTE", "ENGENHEIRO"],
  projetos: ["ENGENHEIRO", "GESTOR_COMERCIAL"],
  orgaos: ["ENGENHEIRO"],
  laudos: ["ENGENHEIRO", "GESTOR_COMERCIAL"],
  contratos: ["GESTOR_COMERCIAL", "FINANCEIRO", "ATENDENTE"],
  clientes: ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ATENDENTE", "ENGENHEIRO", "FINANCEIRO"],
  estoque: ["ATENDENTE", "ENGENHEIRO", "FINANCEIRO"],
  frota: ["ATENDENTE", "ENGENHEIRO"],
  ferramentas: ["ENGENHEIRO", "ATENDENTE"],
  pessoas: ["ENGENHEIRO"],
  patrimonio: ["FINANCEIRO"],
  financeiro: ["FINANCEIRO"],
  configuracoes: [],
};

export function temPerfil(perfis: readonly Perfil[], ...aceitos: Perfil[]): boolean {
  return perfis.some((p) => aceitos.includes(p));
}

export function podeAcessarModulo(perfis: readonly Perfil[], slug: string): boolean {
  if (perfis.includes("DONO")) return true;
  return temPerfil(perfis, ...(ACESSO[slug] ?? []));
}

export function modulosVisiveis(perfis: readonly Perfil[]) {
  return MENU_COMPUTADOR.map((g) => ({ ...g, itens: g.itens.filter((i) => podeAcessarModulo(perfis, i.slug)) })).filter(
    (g) => g.itens.length > 0,
  );
}

/** Para onde a pessoa vai depois do login. Perfil de escritório tem prioridade. */
export function rotaInicial(perfis: readonly Perfil[]): string {
  if (temPerfil(perfis, "DONO", "FINANCEIRO")) return "/painel/executivo";
  // Gestor comercial abre no painel da equipe (o painel geral tem financeiro e RH, fora do perfil).
  if (temPerfil(perfis, "GESTOR_COMERCIAL")) return "/comercial/desempenho";
  if (temPerfil(perfis, "VENDEDOR_INTERNO")) return "/comercial";
  if (temPerfil(perfis, "ATENDENTE")) return "/atendimento";
  if (temPerfil(perfis, "ENGENHEIRO")) return "/projetos";
  if (temPerfil(perfis, "VENDEDOR_EXTERNO")) return "/vendedor";
  if (temPerfil(perfis, "TECNICO")) return "/tecnico";
  return "/entrar";
}
