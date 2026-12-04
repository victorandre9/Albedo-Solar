import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MenuLateral, iniciais } from "./MenuLateral";
import { BarraInferior } from "./BarraInferior";
import { ABAS_TECNICO, MENU_COMPUTADOR } from "@/lib/navegacao";

const rota = { atual: "/painel" };
vi.mock("next/navigation", () => ({ usePathname: () => rota.atual, useRouter: () => ({ back() {}, push() {} }) }));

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
    // À vista no topo e dentro do perfil (celular), e no fim do menu (computador).
    expect(screen.getAllByRole("button", { name: "Sair" })).toHaveLength(3);
    expect(screen.getAllByText("Ana")).toHaveLength(2);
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
    // Com menu inferior, o Mais abre o menu completo: o ☰ do topo sai e dá lugar ao trocar usuário.
    expect(screen.queryByRole("button", { name: /abrir menu|fechar menu/i })).toBeNull();
  });

  it("trocar usuário fica à vista no topo, ao lado do perfil", () => {
    const { container } = render(<MenuLateral estilo="moderno" abasInferior={abas} marca={marca} grupos={MENU_COMPUTADOR}
      usuario={{ nome: "Ana (exemplo)", papel: "Dono" }} acaoSair={async () => {}} rotuloSair="Trocar usuário" />);
    const topo = container.querySelector("header")!;
    expect(topo).toContainElement(screen.getAllByRole("button", { name: "Trocar usuário" })[0]);
    expect(topo).toHaveTextContent("Trocar");
  });

  it("menu do perfil traz nome, papel e o que for passado (visual, trocar usuário)", async () => {
    render(<MenuLateral estilo="moderno" abasInferior={abas} marca={marca} grupos={MENU_COMPUTADOR}
      usuario={{ nome: "Ana (exemplo)", papel: "Dono" }} extraPerfil={<p>Visual do app</p>} />);
    await userEvent.click(screen.getByText("Perfil (visual do app e trocar usuário)"));
    expect(screen.getAllByText("Ana (exemplo)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Visual do app").length).toBeGreaterThan(0);
  });
});

describe("MenuLateral no visual clássico (celular)", () => {
  const abas = [
    { slug: "inicio", rotulo: "Início", href: "/painel/executivo", icone: "inicio" as const, fase: 0 as const, descricao: "" },
    { slug: "painel", rotulo: "Indicadores", href: "/painel", icone: "indicadores" as const, fase: 0 as const, descricao: "" },
  ];

  it("também tem o menu inferior flutuante, com o nome visível e o Mais", async () => {
    rota.atual = "/painel";
    render(<MenuLateral abasInferior={abas} marca={marca} grupos={MENU_COMPUTADOR} />);
    const barra = screen.getByRole("navigation", { name: "Atalhos" });
    const indicadores = screen.getByRole("link", { name: "Indicadores" });
    expect(barra).toContainElement(indicadores);
    expect(indicadores).toHaveAttribute("aria-current", "page");
    expect(indicadores.querySelector(".sr-only")).toBeNull();
    const mais = screen.getByRole("button", { name: "Mais" });
    await userEvent.click(mais);
    expect(mais).toHaveAttribute("aria-expanded", "true");
  });
});

describe("perfil no topo (troca de visual e de usuário)", () => {
  it("clássico também tem o botão de perfil com o visual e o trocar usuário", () => {
    const sair = async () => {};
    render(<MenuLateral marca={marca} grupos={MENU_COMPUTADOR} usuario={{ nome: "Dono GreenSol (exemplo)", papel: "Diretoria" }}
      acaoSair={sair} rotuloSair="Trocar usuário" extraPerfil={<p>Visual do app</p>} />);
    const resumo = screen.getByText("Perfil (visual do app e trocar usuário)").closest("summary")!;
    expect(resumo).toHaveTextContent("DG");
    const painel = resumo.parentElement!;
    expect(painel).toHaveTextContent("Visual do app");
    expect(painel).toHaveTextContent("Trocar usuário");
    expect(painel).toHaveTextContent("Diretoria");
    // No topo (botão próprio, à vista), no perfil e no fim do menu.
    expect(screen.getAllByRole("button", { name: "Trocar usuário" })).toHaveLength(3);
  });

  it("iniciais ignoram o (exemplo)", () => {
    expect(iniciais("Dono GreenSol (exemplo)")).toBe("DG");
    expect(iniciais("Ana")).toBe("A");
    expect(iniciais("")).toBe("?");
  });
});

describe("apps de celular (técnico e vendedor)", () => {
  it("trocar usuário fica à vista no topo da tela, não só no fim da página", async () => {
    const { ShellCelular } = await import("./ShellCelular");
    rota.atual = "/tecnico";
    render(
      <ShellCelular abas={ABAS_TECNICO} rotulo="Navegação do técnico" acaoSair={async () => {}} rotuloSair="Trocar usuário" usuarioId="u1" inicio="/tecnico">
        <p>conteúdo</p>
      </ShellCelular>,
    );
    const botoes = screen.getAllByRole("button", { name: "Trocar usuário" });
    expect(botoes.some((b) => b.closest("#trocar-topo"))).toBe(true);
  });
});
