import { describe, expect, it } from "vitest";
import { COOKIE_ESTILO, lerPreferencia, resolverEstilo } from "./estilo";

describe("qual visual abre", () => {
  it("a escolha da pessoa vale sobre o padrão da empresa", () => {
    expect(resolverEstilo("classico", "moderno")).toBe("classico");
    expect(resolverEstilo("moderno", "classico")).toBe("moderno");
  });

  it("sem escolha (ou valor estranho no cookie) segue a empresa", () => {
    expect(resolverEstilo(undefined, "classico")).toBe("classico");
    expect(resolverEstilo("neon", "moderno")).toBe("moderno");
    expect(lerPreferencia("<script>")).toBeNull();
  });

  it("cookie tem nome fixo", () => {
    expect(COOKIE_ESTILO).toBe("albedo-estilo");
  });
});
