import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Wallet } from "lucide-react";
import { AbasSecao, Indicador } from "./primitivos";

describe("AbasSecao", () => {
  it("marca só a aba atual e mantém todos os links", () => {
    render(<AbasSecao rotulo="Seções do comercial" atual="/comercial" abas={[{ href: "/comercial/desempenho", rotulo: "Desempenho" }, { href: "/comercial", rotulo: "Minha fila" }]} />);
    const nav = screen.getByRole("navigation", { name: "Seções do comercial" });
    expect(nav.querySelectorAll("a")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Minha fila" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Desempenho" })).not.toHaveAttribute("aria-current");
  });
});

describe("Indicador", () => {
  it("ícone é decorativo; anel só com número real", () => {
    const { rerender } = render(<Indicador rotulo="Resultado" valor="R$ 10,00" detalhe="Margem 40%" icone={Wallet} progresso={0.4} />);
    expect(screen.getByRole("img", { name: "Resultado: 40%" })).toBeInTheDocument();
    rerender(<Indicador rotulo="Resultado" valor="—" detalhe="Sem receita" icone={Wallet} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
