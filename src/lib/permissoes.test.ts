import { describe, expect, it } from "vitest";
import { abasEscritorio, podeAcessarModulo, rotaInicial, temPerfil, modulosVisiveis } from "./permissoes";

describe("permissões por perfil", () => {
  it("dono acessa tudo", () => {
    expect(podeAcessarModulo(["DONO"], "configuracoes")).toBe(true);
    expect(podeAcessarModulo(["DONO"], "financeiro")).toBe(true);
  });

  it("técnico não acessa painel nem configurações", () => {
    expect(podeAcessarModulo(["TECNICO"], "painel")).toBe(false);
    expect(podeAcessarModulo(["TECNICO"], "configuracoes")).toBe(false);
  });

  it("vendedor interno acessa comercial e clientes, não financeiro", () => {
    expect(podeAcessarModulo(["VENDEDOR_INTERNO"], "comercial")).toBe(true);
    expect(podeAcessarModulo(["VENDEDOR_INTERNO"], "clientes")).toBe(true);
    expect(podeAcessarModulo(["VENDEDOR_INTERNO"], "financeiro")).toBe(false);
  });

  it("perfis somam acessos", () => {
    expect(podeAcessarModulo(["ENGENHEIRO", "FINANCEIRO"], "laudos")).toBe(true);
    expect(podeAcessarModulo(["ENGENHEIRO", "FINANCEIRO"], "financeiro")).toBe(true);
  });

  it("rota inicial por perfil", () => {
    expect(rotaInicial(["TECNICO"])).toBe("/tecnico");
    expect(rotaInicial(["VENDEDOR_EXTERNO"])).toBe("/vendedor");
    expect(rotaInicial(["VENDEDOR_INTERNO"])).toBe("/comercial");
    expect(rotaInicial(["ATENDENTE"])).toBe("/atendimento");
    expect(rotaInicial(["DONO"])).toBe("/painel/executivo");
    expect(rotaInicial(["GESTOR_COMERCIAL"])).toBe("/comercial/desempenho");
    expect(rotaInicial(["DONO", "TECNICO"])).toBe("/painel/executivo");
  });

  it("menu mostra só módulos permitidos", () => {
    const slugs = modulosVisiveis(["VENDEDOR_INTERNO"]).flatMap((g) => g.itens).map((i) => i.slug);
    expect(slugs).toContain("comercial");
    expect(slugs).not.toContain("configuracoes");
    expect(modulosVisiveis(["VENDEDOR_INTERNO"]).every((g) => g.itens.length > 0)).toBe(true);
  });

  it("temPerfil", () => {
    expect(temPerfil(["DONO"], "DONO", "FINANCEIRO")).toBe(true);
    expect(temPerfil(["TECNICO"], "DONO")).toBe(false);
  });
});

describe("menu inferior do escritório (visual moderno, celular)", () => {
  const hrefs = (p: Parameters<typeof abasEscritorio>[0]) => abasEscritorio(p).map((a) => a.href);

  it("dono: início, indicadores, operações e mais", () => {
    expect(abasEscritorio(["DONO"]).map((a) => a.rotulo)).toEqual(["Início", "Indicadores", "Operações"]);
    expect(hrefs(["DONO"])).toEqual(["/painel/executivo", "/painel", "/ordens-de-servico"]);
  });

  it("só mostra o que o perfil abre e nunca repete o início", () => {
    for (const perfis of [["FINANCEIRO"], ["ATENDENTE"], ["ENGENHEIRO"], ["GESTOR_COMERCIAL"], ["VENDEDOR_INTERNO"]] as const) {
      const abas = abasEscritorio([...perfis]);
      expect(abas[0].href).toBe(rotaInicial([...perfis]));
      expect(new Set(abas.map((a) => a.href)).size).toBe(abas.length);
      expect(abas.length).toBeLessThanOrEqual(3);
      for (const a of abas.slice(1)) expect(podeAcessarModulo([...perfis], a.href.split("/")[1])).toBe(true);
    }
    expect(hrefs(["FINANCEIRO"])).not.toContain("/ordens-de-servico");
  });
});
