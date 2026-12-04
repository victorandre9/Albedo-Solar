export type Variacao = { texto: string; direcao: "sobe" | "desce" | "igual"; melhor: boolean | null };

/**
 * Variação do período atual contra o anterior, só com dados reais.
 * "valor" (R$, minutos): percentual relativo; "taxa" (0 a 1): diferença em pontos percentuais.
 * Sem base (anterior nulo ou zero num valor) devolve null: a tela não mostra comparativo.
 */
export function variacao(atual: number | null, anterior: number | null, o: { tipo: "valor" | "taxa"; menorMelhor?: boolean }): Variacao | null {
  if (atual == null || anterior == null) return null;
  if (o.tipo === "valor" && anterior === 0) return null;
  const n = o.tipo === "valor" ? Math.round(((atual - anterior) / Math.abs(anterior)) * 100) : Math.round((atual - anterior) * 100);
  const direcao = n > 0 ? "sobe" : n < 0 ? "desce" : "igual";
  const sufixo = o.tipo === "valor" ? "%" : " p.p.";
  const texto = `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}${sufixo}`;
  return { texto, direcao, melhor: direcao === "igual" ? null : (direcao === "sobe") !== Boolean(o.menorMelhor) };
}
