import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PainelDono as PainelDoDono } from "./PainelDono";
import { FilaVendedorInterno } from "./FilaVendedorInterno";
import { HojeTecnico as HojeDoTecnico } from "./HojeTecnico";
import { HojeVendedorExterno as HojeDoVendedorExterno } from "./HojeVendedorExterno";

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

  it("Fila do vendedor interno: leads com cronômetro de resposta e carteiras apoiadas", () => {
    render(<FilaVendedorInterno />);
    expect(screen.getByRole("heading", { level: 1, name: "Minha fila" })).toBeInTheDocument();
    expect(screen.getByText("Dados de exemplo")).toBeInTheDocument();
    const fila = screen.getByRole("region", { name: "Leads aguardando" });
    expect(within(fila).getAllByRole("listitem")).toHaveLength(5);
    expect(within(fila).getAllByRole("timer")).toHaveLength(5);
    expect(screen.getByRole("region", { name: "Carteiras que apoio" })).toHaveTextContent("Carlos");
  });

  it("Hoje do técnico: chamado de plantão com cronômetro e ação de aceitar", () => {
    render(<HojeDoTecnico />);
    expect(screen.getByRole("heading", { level: 1, name: "Hoje" })).toBeInTheDocument();
    expect(screen.getByText("Dados de exemplo")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("24 min");
    expect(screen.getByRole("link", { name: "Aceitar e ir" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ligar para o cliente" })).toBeInTheDocument();
  });

  it("Hoje do vendedor externo: rota, 4 visitas e check-in na próxima", () => {
    render(<HojeDoVendedorExterno />);
    expect(screen.getByText("Dados de exemplo")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Rota do dia" })).toHaveTextContent("4 visitas");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.getAllByRole("link", { name: "Fazer check-in" })).toHaveLength(1);
  });
});
