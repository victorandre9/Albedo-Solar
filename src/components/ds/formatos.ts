import { formatarCentavos } from "@/lib/dinheiro";

export type FormatoNumero = "reais" | "taxa" | "inteiro" | "minutos";

/** Formatos usados nos números do Design System (o mesmo texto no servidor e no navegador). */
export function formatarNumero(n: number, formato: FormatoNumero): string {
  if (formato === "reais") return formatarCentavos(Math.round(n));
  if (formato === "taxa") return `${Math.round(n * 100)}%`;
  if (formato === "minutos") return `${Math.round(n)} min`;
  return Math.round(n).toLocaleString("pt-BR");
}
