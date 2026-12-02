import { describe, expect, it } from "vitest";
import { TEMA_GREENSOL, criarTema, temaParaVariaveisCss, paresDeTexto } from "./tema";
import { passaAA } from "./contraste";

describe("TEMA_GREENSOL", () => {
  it("usa as cores oficiais do cliente", () => {
    expect(TEMA_GREENSOL.cores.primaria).toBe("#3E8E2F");
    expect(TEMA_GREENSOL.cores.primariaTexto).toBe("#2A6B1F");
    expect(TEMA_GREENSOL.cores.destaque).toBe("#F2B705");
    expect(TEMA_GREENSOL.cores.secundaria).toBe("#1D5FB8");
    expect(TEMA_GREENSOL.cores.superficie).toBe("#FFFFFF");
  });

  it("todo par de texto passa AA", () => {
    for (const par of paresDeTexto(TEMA_GREENSOL)) {
      expect(passaAA(par.texto, par.fundo), par.nome).toBe(true);
    }
  });
});

describe("criarTema", () => {
  it("usa a primária como cor de ação quando o texto branco passa AA", () => {
    const tema = criarTema({
      ...TEMA_GREENSOL.base,
      cores: { ...TEMA_GREENSOL.base.cores, primaria: "#1E5C14" },
    });
    expect(tema.cores.acao).toBe("#1E5C14");
  });

  it("cai para a primária de texto quando a primária não passa AA com branco", () => {
    expect(TEMA_GREENSOL.cores.acao).toBe("#2A6B1F");
  });

  it("recusa tema cujo texto principal não passa AA", () => {
    expect(() =>
      criarTema({
        ...TEMA_GREENSOL.base,
        cores: { ...TEMA_GREENSOL.base.cores, primariaTexto: "#9ccc8f" },
      }),
    ).toThrow(/contraste/i);
  });
});

describe("temaParaVariaveisCss", () => {
  it("gera variáveis --cor-* para cada token", () => {
    const vars = temaParaVariaveisCss(TEMA_GREENSOL);
    expect(vars["--cor-primaria"]).toBe("#3E8E2F");
    expect(vars["--cor-acao"]).toBe("#2A6B1F");
    expect(vars["--cor-destaque"]).toBe("#F2B705");
    expect(Object.keys(vars).every((k) => k.startsWith("--cor-"))).toBe(true);
  });
});

describe("criarTema: validação de cores", () => {
  it("recusa cor que não é hex (evita injeção de CSS quando o tema vier do banco)", () => {
    expect(() =>
      criarTema({
        ...TEMA_GREENSOL.base,
        cores: { ...TEMA_GREENSOL.base.cores, borda: "red;background:url(x)" },
      }),
    ).toThrow(/cor inválida/i);
  });
});
