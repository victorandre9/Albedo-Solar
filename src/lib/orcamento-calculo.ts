export type LinhaValor = { quantidade: number; precoUnitCentavos: number; custoUnitCentavos: number };

/** Total, custo e margem de uma opção (centavos inteiros; cada linha arredondada). */
export function totaisOpcao(itens: LinhaValor[]) {
  const totalCentavos = itens.reduce((t, i) => t + Math.round(i.quantidade * i.precoUnitCentavos), 0);
  const custoCentavos = itens.reduce((t, i) => t + Math.round(i.quantidade * i.custoUnitCentavos), 0);
  return { totalCentavos, custoCentavos, margem: totalCentavos > 0 ? (totalCentavos - custoCentavos) / totalCentavos : 0 };
}

/** Validade conta a partir do envio. Rascunho (sem envio) não vence. */
export function vencido(enviadoEm: Date | null, validadeDias: number, agora: Date): boolean {
  if (!enviadoEm) return false;
  return agora.getTime() > enviadoEm.getTime() + validadeDias * 86_400_000;
}

export const ROTULO_NIVEL = { BASICA: "Básica", RECOMENDADA: "Recomendada", COMPLETA: "Completa" } as const;
