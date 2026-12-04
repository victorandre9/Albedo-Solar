import { describe, expect, it } from "vitest";
import { podeAcessarModulo, rotaInicial, temPerfil, modulosVisiveis } from "./permissoes";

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
