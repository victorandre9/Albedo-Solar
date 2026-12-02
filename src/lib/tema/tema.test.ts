import { describe, expect, it } from "vitest";
import { TEMA_GREENSOL, criarTema, temaParaVariaveisCss, paresDeTexto } from "./tema";
import { passaAA } from "./contraste";

describe("TEMA_GREENSOL", () => {
  it("usa as cores tiradas da logo oficial", () => {
    expect(TEMA_GREENSOL.cores.primaria).toBe("#019506");
    expect(TEMA_GREENSOL.cores.primariaTexto).toBe("#045E03");
    expect(TEMA_GREENSOL.cores.destaque).toBe("#F9BD07");
    expect(TEMA_GREENSOL.cores.secundaria).toBe("#0050C0");
    expect(TEMA_GREENSOL.cores.superficie).toBe("#FFFFFF");
  });

  it("tem gradientes 3D de verde e amarelo como na logo", () => {
    expect(TEMA_GREENSOL.gradientes.marca).toEqual(["#9FE603", "#019506", "#045E03"]);
    expect(TEMA_GREENSOL.gradientes.destaque).toEqual(["#FFEF03", "#F9BD07", "#EAA202"]);
  });

  it("aponta para a logo e os ícones da empresa", () => {
    expect(TEMA_GREENSOL.marca.logo).toMatch(/^\/marcas\/greensol\//);
    expect(TEMA_GREENSOL.marca.icones.map((i) => i.tamanho)).toEqual([192, 512]);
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
    expect(TEMA_GREENSOL.cores.acao).toBe("#045E03");
  });

  it("recusa gradiente de botão em que o texto branco não passa AA em alguma parada", () => {
    expect(() =>
      criarTema({
        ...TEMA_GREENSOL.base,
        gradientes: { ...TEMA_GREENSOL.base.gradientes, acao: ["#9FE603", "#045E03"] },
      }),
    ).toThrow(/contraste/i);
  });

  it("recusa gradiente com cor inválida", () => {
    expect(() =>
      criarTema({
        ...TEMA_GREENSOL.base,
        gradientes: { ...TEMA_GREENSOL.base.gradientes, marca: ["#9FE603", "url(x)", "#045E03"] },
      }),
    ).toThrow(/cor inválida/i);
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
    expect(vars["--cor-primaria"]).toBe("#019506");
    expect(vars["--cor-acao"]).toBe("#045E03");
    expect(vars["--cor-destaque"]).toBe("#F9BD07");
    expect(vars["--grad-acao"]).toBe("#16800A, #045E03");
    expect(vars["--grad-marca"]).toBe("#9FE603, #019506, #045E03");
    expect(Object.keys(vars).every((k) => /^--(cor|grad)-/.test(k))).toBe(true);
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
