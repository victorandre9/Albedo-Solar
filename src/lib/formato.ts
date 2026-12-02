const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function moeda(valor: number): string {
  return BRL.format(valor);
}

export function moedaCompacta(valor: number): string {
  if (Math.abs(valor) >= 1000) return `R$ ${Math.round(valor / 1000).toLocaleString("pt-BR")} mil`;
  return `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
}

export function percentual(fracao: number): string {
  return `${Math.round(fracao * 100)}%`;
}
