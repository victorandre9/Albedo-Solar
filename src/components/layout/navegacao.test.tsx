import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuLateral } from "./MenuLateral";
import { BarraInferior } from "./BarraInferior";
import { ABAS_TECNICO, MENU_COMPUTADOR } from "@/lib/navegacao";

const rota = { atual: "/painel" };
vi.mock("next/navigation", () => ({ usePathname: () => rota.atual }));

import { TEMA_GREENSOL } from "@/lib/tema/tema";

const marca = TEMA_GREENSOL.marca;

describe("MenuLateral", () => {
  beforeEach(() => {
    rota.atual = "/painel";
  });

  it("marca só o item da rota atual com aria-current", () => {
    render(<MenuLateral marca={marca} grupos={MENU_COMPUTADOR} />);
    const ativos = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
    expect(ativos).toHaveLength(1);
    expect(ativos[0]).toHaveTextContent("Painel");
  });

  it("considera subrotas como ativas", () => {
    rota.atual = "/frota/veiculo-1";
    render(<MenuLateral marca={marca} grupos={MENU_COMPUTADOR} />);
    expect(screen.getByRole("link", { name: /Frota/ })).toHaveAttribute("aria-current", "page");
  });

  it("no celular, o botão Menu abre e fecha a navegação", async () => {
    render(<MenuLateral marca={marca} grupos={MENU_COMPUTADOR} />);
    const botao = screen.getByRole("button", { name: /menu/i });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
  });
});

describe("BarraInferior", () => {
  it("mostra as 5 abas e marca a atual", () => {
    rota.atual = "/tecnico";
    render(<BarraInferior abas={ABAS_TECNICO} rotulo="Navegação do técnico" />);
    expect(screen.getAllByRole("link")).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Hoje" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Ponto" })).not.toHaveAttribute("aria-current");
  });

  it("aba raiz não fica ativa em subrota de outra aba", () => {
    rota.atual = "/tecnico/ponto";
    render(<BarraInferior abas={ABAS_TECNICO} rotulo="Navegação do técnico" />);
    expect(screen.getByRole("link", { name: "Hoje" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Ponto" })).toHaveAttribute("aria-current", "page");
  });
});

describe("MenuLateral com usuário", () => {
  it("mostra só os grupos recebidos e o botão Sair", () => {
    rota.atual = "/comercial";
    const grupos = [{ itens: MENU_COMPUTADOR[0].itens.filter((i) => i.slug === "comercial") }];
    render(<MenuLateral marca={marca} grupos={grupos} usuario={{ nome: "Ana", papel: "Vendedor interno" }} acaoSair={async () => {}} />);
    expect(screen.getAllByRole("link").filter((l) => l.getAttribute("href") !== "/painel")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Sair" })).toBeInTheDocument();
    expect(screen.getByText("Ana")).toBeInTheDocument();
  });
});

describe("MenuLateral no visual moderno (celular)", () => {
  beforeEach(() => {
    rota.atual = "/painel";
  });
  const abas = [
    { slug: "inicio", rotulo: "Início", href: "/painel/executivo", icone: "inicio" as const, fase: 0 as const, descricao: "" },
    { slug: "painel", rotulo: "Indicadores", href: "/painel", icone: "indicadores" as const, fase: 0 as const, descricao: "" },
  ];

  it("menu inferior com os atalhos do perfil e o Mais, que abre o menu completo", async () => {
    render(<MenuLateral estilo="moderno" abasInferior={abas} marca={marca} grupos={MENU_COMPUTADOR} />);
    const barra = screen.getByRole("navigation", { name: "Atalhos" });
    expect(barra).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Indicadores" })).toHaveAttribute("aria-current", "page");
    const mais = screen.getByRole("button", { name: "Mais" });
    expect(mais).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: /abrir menu|fechar menu/i })).toHaveAttribute("aria-expanded", "true");
  });

  it("menu do perfil traz nome, papel e o que for passado (visual, trocar usuário)", async () => {
    render(<MenuLateral estilo="moderno" abasInferior={abas} marca={marca} grupos={MENU_COMPUTADOR}
      usuario={{ nome: "Ana (exemplo)", papel: "Dono" }} extraPerfil={<p>Visual do app</p>} />);
    await userEvent.click(screen.getByText("Perfil", { selector: "span" }));
    expect(screen.getAllByText("Ana (exemplo)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Visual do app").length).toBeGreaterThan(0);
  });
});
