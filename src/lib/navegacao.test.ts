import { describe, expect, it } from "vitest";
import { MENU_COMPUTADOR, ABAS_TECNICO, ABAS_VENDEDOR_EXTERNO, moduloPorSlug } from "./navegacao";

describe("menu do computador", () => {
  it("tem os 16 itens na ordem do plano", () => {
    expect(MENU_COMPUTADOR.flatMap((g) => g.itens).map((i) => i.rotulo)).toEqual([
      "Painel",
      "Atendimento 24h",
      "Comercial",
      "Ordens de serviço",
      "Projetos e obras",
      "Concessionária e órgãos",
      "Laudos e ART",
      "Contratos",
      "Clientes e imóveis",
      "Estoque e produtos",
      "Frota",
      "Ferramentas",
      "Pessoas (ponto, EPI, NR)",
      "Patrimônio",
      "Financeiro gerencial",
      "Configurações",
    ]);
  });

  it("hrefs são únicos", () => {
    const hrefs = MENU_COMPUTADOR.flatMap((g) => g.itens).map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("encontra módulo futuro pelo slug com a fase prevista", () => {
    expect(moduloPorSlug("frota")).toMatchObject({ rotulo: "Frota", fase: 6 });
    expect(moduloPorSlug("estoque")).toMatchObject({ fase: 2 });
    expect(moduloPorSlug("nao-existe")).toBeUndefined();
  });
});

describe("abas do celular", () => {
  it("técnico: Hoje, Chamado, Ponto, Veículo, Mais", () => {
    expect(ABAS_TECNICO.map((a) => a.rotulo)).toEqual(["Hoje", "Chamado", "Ponto", "Veículo", "Mais"]);
  });
  it("vendedor externo: Hoje, Clientes, Novo negócio, Propostas, Minha comissão", () => {
    expect(ABAS_VENDEDOR_EXTERNO.map((a) => a.rotulo)).toEqual([
      "Hoje",
      "Clientes",
      "Novo negócio",
      "Propostas",
      "Minha comissão",
    ]);
  });
});
