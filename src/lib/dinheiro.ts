const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Lê um valor digitado em reais e devolve centavos.
 * Aceita "1.234,56", "1234,5", "R$ 89,90", "150" e "12.5" (ponto decimal só com 1 ou 2 casas).
 */
export function lerReais(texto: string): number {
  let v = texto.replace(/R\$|\s/g, "");
  if (!/^\d[\d.,]*$/.test(v)) return NaN;
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(v)) v = v.replace(/\./g, "");
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export function formatarCentavos(centavos: number): string {
  return BRL.format(centavos / 100);
}

/** Para preencher campo de formulário: "89,90". */
export function centavosParaReais(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}
