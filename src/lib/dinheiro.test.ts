import { describe, expect, it } from "vitest";
import { lerReais, centavosParaReais, formatarCentavos } from "./dinheiro";

describe("dinheiro", () => {
  it("lê valores digitados em reais para centavos", () => {
    expect(lerReais("1.234,56")).toBe(123456);
    expect(lerReais("1234,5")).toBe(123450);
    expect(lerReais("R$ 89,90")).toBe(8990);
    expect(lerReais("150")).toBe(15000);
    expect(lerReais("12.5")).toBe(1250);
    expect(lerReais("1.250")).toBe(125000);
    expect(lerReais("")).toBeNaN();
    expect(lerReais("abc")).toBeNaN();
  });
  it("formata centavos", () => {
    expect(formatarCentavos(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(centavosParaReais(8990)).toBe("89,90");
  });
});

it("rejeita mais de 2 casas e não erra arredondamento", () => {
  expect(lerReais("1,005")).toBeNaN();
  expect(lerReais("0,29")).toBe(29);
  expect(lerReais("1.234.567,89")).toBe(123456789);
});
