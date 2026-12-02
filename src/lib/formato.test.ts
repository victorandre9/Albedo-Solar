import { describe, expect, it } from "vitest";
import { moeda, moedaCompacta, moedaInteira, percentual } from "./formato";

const limpar = (s: string) => s.replace(/\s/g, " ");

describe("formato", () => {
  it("moeda em reais", () => {
    expect(limpar(moeda(6650))).toBe("R$ 6.650,00");
    expect(limpar(moeda(1.42))).toBe("R$ 1,42");
  });
  it("moeda inteira sem centavos", () => {
    expect(limpar(moedaInteira(6650))).toBe("R$ 6.650");
  });
  it("moeda compacta em mil", () => {
    expect(limpar(moedaCompacta(214000))).toBe("R$ 214 mil");
    expect(limpar(moedaCompacta(850))).toBe("R$ 850");
  });
  it("percentual inteiro", () => {
    expect(percentual(0.2249)).toBe("22%");
  });
});
