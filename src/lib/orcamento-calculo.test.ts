import { describe, expect, it } from "vitest";
import { totaisOpcao, vencido } from "./orcamento-calculo";

describe("cálculo do orçamento", () => {
  it("soma preço e custo por quantidade e calcula margem", () => {
    const t = totaisOpcao([
      { quantidade: 2, precoUnitCentavos: 1000, custoUnitCentavos: 400 },
      { quantidade: 1.5, precoUnitCentavos: 333, custoUnitCentavos: 0 },
    ]);
    expect(t).toEqual({ totalCentavos: 2500, custoCentavos: 800, margem: (2500 - 800) / 2500 });
  });
  it("opção vazia tem margem zero", () => {
    expect(totaisOpcao([])).toEqual({ totalCentavos: 0, custoCentavos: 0, margem: 0 });
  });
  it("validade vence depois dos dias contados do envio", () => {
    const env = new Date("2026-12-01T12:00:00Z");
    expect(vencido(env, 15, new Date("2026-12-16T11:00:00Z"))).toBe(false);
    expect(vencido(env, 15, new Date("2026-12-16T13:00:00Z"))).toBe(true);
    expect(vencido(null, 15, new Date())).toBe(false);
  });
});
