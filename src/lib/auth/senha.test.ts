import { describe, expect, it } from "vitest";
import { gerarHashSenha, conferirSenha } from "./senha";

describe("senha", () => {
  it("gera hash diferente a cada vez e confere", async () => {
    const h1 = await gerarHashSenha("segredo-forte-1");
    const h2 = await gerarHashSenha("segredo-forte-1");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$")).toBe(true);
    expect(await conferirSenha("segredo-forte-1", h1)).toBe(true);
    expect(await conferirSenha("errada", h1)).toBe(false);
  });

  it("hash malformado não confere e não explode", async () => {
    expect(await conferirSenha("x", "lixo")).toBe(false);
  });
});
