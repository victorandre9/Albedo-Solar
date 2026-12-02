export type Marcos = { CONTRATO: number; PAGAMENTO: number; CONCLUSAO: number };

/** Divide a comissão pelos percentuais dos marcos; a diferença de arredondamento vai para o último marco com valor. */
export function dividirComissao(totalCentavos: number, perc: Marcos): Marcos {
  const ordem = ["CONTRATO", "PAGAMENTO", "CONCLUSAO"] as const;
  const r: Marcos = { CONTRATO: 0, PAGAMENTO: 0, CONCLUSAO: 0 };
  for (const m of ordem) r[m] = Math.round((totalCentavos * perc[m]) / 100);
  const ultimo = [...ordem].reverse().find((m) => perc[m] > 0);
  if (ultimo) r[ultimo] += totalCentavos - (r.CONTRATO + r.PAGAMENTO + r.CONCLUSAO);
  return r;
}

/**
 * Quem recebe e quanto (em % da comissão):
 * - com dono da carteira: o dono; no modo compartilhado, os apoios levam seus percentuais e o dono o restante;
 * - sem dono: quem fez o orçamento.
 */
export function participacoes(d: {
  modo: "SEPARADAS" | "EXTERNO_DONO_INTERNO_APOIA" | "COMPARTILHADA";
  donoId: string | null;
  vendedorId: string;
  apoios: { usuarioId: string; percentual: number | null }[];
}): { usuarioId: string; parte: number }[] {
  if (!d.donoId) return [{ usuarioId: d.vendedorId, parte: 100 }];
  if (d.modo !== "COMPARTILHADA") return [{ usuarioId: d.donoId, parte: 100 }];
  const apoios = d.apoios.filter((a) => (a.percentual ?? 0) > 0 && a.usuarioId !== d.donoId).map((a) => ({ usuarioId: a.usuarioId, parte: a.percentual! }));
  const resto = 100 - apoios.reduce((t, a) => t + a.parte, 0);
  return [{ usuarioId: d.donoId, parte: resto }, ...apoios].filter((p) => p.parte > 0);
}
