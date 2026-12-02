/** Contraste WCAG 2.x entre duas cores hex (#rgb ou #rrggbb). */

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function validarCor(cor: string): void {
  if (!HEX.test(cor)) throw new Error(`Cor inválida: ${cor}`);
}

function canais(cor: string): [number, number, number] {
  validarCor(cor);
  let hex = cor.slice(1);
  if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function luminancia(cor: string): number {
  const [r, g, b] = canais(cor).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function razaoContraste(a: string, b: string): number {
  const [claro, escuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (escuro + 0.05);
}

export type TamanhoTexto = "normal" | "grande";

/** AA: 4,5:1 para texto normal, 3:1 para texto grande (≥ 24px ou ≥ 18,66px negrito). */
export function passaAA(texto: string, fundo: string, tamanho: TamanhoTexto = "normal"): boolean {
  return razaoContraste(texto, fundo) >= (tamanho === "grande" ? 3 : 4.5);
}
