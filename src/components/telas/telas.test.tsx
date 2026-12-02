import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PainelDono as PainelDoDono } from "./PainelDono";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("telas da Fase 0", () => {
  it("Painel do dono: título, aviso de exemplo, 5 linhas e Decida hoje", () => {
    render(<PainelDoDono />);
    expect(screen.getByRole("heading", { level: 1, name: "Onde está o dinheiro" })).toBeInTheDocument();
    expect(screen.getByText("Dados de exemplo")).toBeInTheDocument();
    const tabela = screen.getByRole("table");
    expect(within(tabela).getAllByRole("row")).toHaveLength(6);
    const decida = screen.getByRole("region", { name: "Decida hoje" });
    expect(within(decida).getAllByRole("link")).toHaveLength(5);
  });



});
