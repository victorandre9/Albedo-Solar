import { describe, expect, it } from "vitest";
import { TEMA_GREENSOL, criarTema, temaParaVariaveisCss, paresDeTexto } from "./tema";
import { passaAA } from "./contraste";

describe("TEMA_GREENSOL", () => {
  it("usa as cores tiradas da logo oficial", () => {
    expect(TEMA_GREENSOL.cores.primaria).toBe("#30885A");
    expect(TEMA_GREENSOL.cores.primariaTexto).toBe("#103E2B");
    expect(TEMA_GREENSOL.cores.destaque).toBe("#E9B949");
    expect(TEMA_GREENSOL.cores.secundaria).toBe("#0050C0");
    expect(TEMA_GREENSOL.cores.superficie).toBe("#FFFFFF");
  });

  it("tem gradientes 3D de verde e amarelo como na logo", () => {
    expect(TEMA_GREENSOL.gradientes.marca).toEqual(["#30885A", "#30885A"]);
    expect(TEMA_GREENSOL.gradientes.destaque).toEqual(["#E9B949", "#E9B949"]);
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
    expect(TEMA_GREENSOL.cores.acao).toBe("#103E2B");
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
    expect(vars["--cor-primaria"]).toBe("#30885A");
    expect(vars["--cor-acao"]).toBe("#103E2B");
    expect(vars["--cor-destaque"]).toBe("#E9B949");
    expect(vars["--grad-acao"]).toBe("#103E2B, #103E2B");
    expect(vars["--grad-marca"]).toBe("#30885A, #30885A");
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

describe("visual clássico e moderno", () => {
  it("empresa sem escolha abre no moderno", () => {
    expect(TEMA_GREENSOL.estilo).toBe("moderno");
    expect(criarTema({ ...TEMA_GREENSOL.base, estilo: undefined }).estilo).toBe("moderno");
    expect(criarTema({ ...TEMA_GREENSOL.base, estilo: "classico" }).estilo).toBe("classico");
  });

  it("moderno usa a paleta Light Glass; clássico continua a atual", () => {
    const m = temaParaVariaveisCss(TEMA_GREENSOL, "moderno");
    expect(m["--cor-fundo"]).toBe("#F8F9F6");
    expect(m["--cor-primaria"]).toBe("#58A832");
    expect(m["--cor-primaria-texto"]).toBe("#246B20");
    expect(m["--cor-acao"]).toBe("#246B20");
    expect(temaParaVariaveisCss(TEMA_GREENSOL, "classico")["--cor-primaria"]).toBe("#30885A");
  });

  it("sem paleta moderna própria, o moderno reaproveita as cores do clássico", () => {
    const t = criarTema({ ...TEMA_GREENSOL.base, moderno: undefined });
    expect(t.variantes.moderno.cores.primaria).toBe(t.cores.primaria);
  });

  it("todo par de texto do moderno passa AA", () => {
    for (const par of paresDeTexto({ ...TEMA_GREENSOL, ...TEMA_GREENSOL.variantes.moderno })) {
      expect(passaAA(par.texto, par.fundo), par.nome).toBe(true);
    }
  });

  it("recusa paleta moderna sem contraste", () => {
    const b = TEMA_GREENSOL.base;
    expect(() => criarTema({ ...b, moderno: { ...b.moderno!, cores: { ...b.moderno!.cores, textoSuave: "#C0C0C0" } } })).toThrow(/contraste/i);
  });
});

describe("amarelo do nome da marca (Sol)", () => {
  it("GreenSol usa os amarelos medidos na logo, nos dois visuais", () => {
    const amarelosDaLogo = ["#FFD60A", "#F9BD07", "#EAA202"];
    expect(TEMA_GREENSOL.variantes.classico.gradientes.sol).toEqual(amarelosDaLogo);
    expect(TEMA_GREENSOL.variantes.moderno.gradientes.sol).toEqual(amarelosDaLogo);
    expect(temaParaVariaveisCss(TEMA_GREENSOL, "moderno")["--grad-sol"]).toBe(amarelosDaLogo.join(", "));
  });

  it("tema guardado sem `sol` usa o degradê de destaque (continua amarelo)", () => {
    const { sol: _sol, ...semSol } = TEMA_GREENSOL.base.gradientes;
    void _sol;
    const t = criarTema({ ...TEMA_GREENSOL.base, gradientes: semSol, moderno: undefined });
    expect(t.variantes.classico.gradientes.sol).toEqual(TEMA_GREENSOL.base.gradientes.destaque);
  });
});
