const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function moeda(valor: number): string {
  return BRL.format(valor);
}

const BRL_INTEIRO = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function moedaInteira(valor: number): string {
  return BRL_INTEIRO.format(valor);
}

export function moedaCompacta(valor: number): string {
  if (Math.abs(valor) >= 1000) return `R$ ${Math.round(valor / 1000).toLocaleString("pt-BR")} mil`;
  return `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
}

export function percentual(fracao: number): string {
  return `${Math.round(fracao * 100)}%`;
}

/** Potência solar: "5,5 kWp". */
export const formatarKwp = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kWp`;
