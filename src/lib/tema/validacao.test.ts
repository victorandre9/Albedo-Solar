import { describe, expect, it } from "vitest";
import { TEMA_GREENSOL } from "./tema";
import { lerTemaBase } from "./validacao";

describe("lerTemaBase (tema vindo do banco)", () => {
  it("aceita o tema da GreenSol", () => {
    expect(lerTemaBase(TEMA_GREENSOL.base).marca.nome).toBe("GreenSol");
  });
  it("recusa chave de cor desconhecida (evita injeção pelo nome da variável CSS)", () => {
    const t = structuredClone(TEMA_GREENSOL.base) as unknown as { cores: Record<string, string> };
    t.cores["x;}body{display:none"] = "#000000";
    expect(() => lerTemaBase(t)).toThrow();
  });
  it("recusa caminho de logo fora de /marcas/", () => {
    expect(() => lerTemaBase({ ...TEMA_GREENSOL.base, marca: { ...TEMA_GREENSOL.base.marca, logo: "https://mal.exemplo/x.png" } })).toThrow();
    expect(() => lerTemaBase({ ...TEMA_GREENSOL.base, marca: { ...TEMA_GREENSOL.base.marca, logo: "/marcas/../x" } })).toThrow();
  });
});

describe("estilo e paleta moderna no tema guardado", () => {
  it("aceita estilo e paleta moderna; recusa estilo desconhecido", () => {
    expect(lerTemaBase({ ...TEMA_GREENSOL.base, estilo: "classico" }).estilo).toBe("classico");
    expect(lerTemaBase(TEMA_GREENSOL.base).moderno?.cores.fundo).toBe("#F8F9F6");
    expect(() => lerTemaBase({ ...TEMA_GREENSOL.base, estilo: "neon" })).toThrow();
  });
});

describe("amarelo do nome da marca", () => {
  it("aceita tema com e sem o degradê `sol`", () => {
    expect(() => lerTemaBase(TEMA_GREENSOL.base)).not.toThrow();
    const { sol: _sol, ...semSol } = TEMA_GREENSOL.base.gradientes;
    void _sol;
    expect(() => lerTemaBase({ ...TEMA_GREENSOL.base, gradientes: semSol })).not.toThrow();
  });
});
