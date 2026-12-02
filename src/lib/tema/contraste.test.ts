import { describe, expect, it } from "vitest";
import { razaoContraste, passaAA } from "./contraste";

describe("razaoContraste", () => {
  it("preto sobre branco é 21:1", () => {
    expect(razaoContraste("#000000", "#ffffff")).toBeCloseTo(21, 1);
  });

  it("é simétrica", () => {
    expect(razaoContraste("#3e8e2f", "#ffffff")).toBeCloseTo(
      razaoContraste("#ffffff", "#3e8e2f"),
      5,
    );
  });

  it("aceita hex curto e maiúsculo", () => {
    expect(razaoContraste("#FFF", "#000")).toBeCloseTo(21, 1);
  });

  it("rejeita cor inválida", () => {
    expect(() => razaoContraste("verde", "#fff")).toThrow(/cor inválida/i);
  });
});

describe("passaAA", () => {
  it("texto normal exige 4,5:1", () => {
    expect(passaAA("#ffffff", "#3e8e2f")).toBe(false); // 4,11
    expect(passaAA("#ffffff", "#2a6b1f")).toBe(true); // 6,52
  });

  it("texto grande exige 3:1", () => {
    expect(passaAA("#ffffff", "#3e8e2f", "grande")).toBe(true);
  });
});
