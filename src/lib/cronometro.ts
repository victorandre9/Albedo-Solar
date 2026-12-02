export type EstadoCronometro = "no-prazo" | "atencao" | "atrasado";

/** Estado visual do prazo de chegada do plantão. O limite de atenção é configurável por empresa. */
export function estadoCronometro(
  segundosRestantes: number,
  opcoes: { atencaoSegundos?: number } = {},
): EstadoCronometro {
  const atencao = opcoes.atencaoSegundos ?? 10 * 60;
  if (segundosRestantes <= 0) return "atrasado";
  if (segundosRestantes <= atencao) return "atencao";
  return "no-prazo";
}

export function formatarMinutos(segundosRestantes: number): string {
  if (segundosRestantes < 0) return `+${Math.ceil(-segundosRestantes / 60)} min`;
  return `${Math.ceil(segundosRestantes / 60)} min`;
}
