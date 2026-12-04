import { describe, expect, it } from "vitest";
import { variacao } from "./comparativo";

describe("variação contra o período anterior", () => {
  it("valor: percentual relativo, com sinal e se melhorou", () => {
    expect(variacao(120, 100, { tipo: "valor" })).toEqual({ texto: "+20%", direcao: "sobe", melhor: true });
    expect(variacao(80, 100, { tipo: "valor" })).toEqual({ texto: "−20%", direcao: "desce", melhor: false });
    expect(variacao(80, 100, { tipo: "valor", menorMelhor: true })?.melhor).toBe(true);
  });
  it("taxa: diferença em pontos percentuais", () => {
    expect(variacao(0.45, 0.4, { tipo: "taxa" })).toEqual({ texto: "+5 p.p.", direcao: "sobe", melhor: true });
    expect(variacao(0.4, 0.4, { tipo: "taxa" })).toEqual({ texto: "0 p.p.", direcao: "igual", melhor: null });
  });
  it("sem base de comparação não inventa número", () => {
    expect(variacao(100, null, { tipo: "valor" })).toBeNull();
    expect(variacao(null, 100, { tipo: "valor" })).toBeNull();
    expect(variacao(100, 0, { tipo: "valor" })).toBeNull();
    expect(variacao(0.5, null, { tipo: "taxa" })).toBeNull();
  });
});
