import { vi } from "vitest";
vi.mock("@/lib/sessao", () => ({}));
vi.mock("@/lib/auth", () => ({}));
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ResumoPlacar, filtrarPorSituacao } from "./PlacarMetas";
import type { ItemPlacar } from "@/servicos/placar";
import type { TomLeitura } from "@/lib/metas-calculo";

const item = (chave: string, tom: TomLeitura, meta: number | null = 100): ItemPlacar => ({
  chave, rotulo: chave, detalhe: "", area: "FINANCEIRO", unidade: "QTD", sentido: "MAIOR", acumula: true,
  serie: [{ mes: "2026-12", meta, realizado: 50 }],
  atual: { meta, realizado: 50, esperado: null, pct: 0.5, tom, situacao: "x" },
} as ItemPlacar);

const itens = [item("A", "secundaria"), item("B", "primaria"), item("C", "destaque"), item("D", "perigo"), item("E", "perigo", null)];

describe("filtrarPorSituacao", () => {
  it("separa as metas com meta e dados pela situação", () => {
    expect(filtrarPorSituacao(itens, "todas").map((i) => i.chave)).toEqual(["A", "B", "C", "D"]);
    expect(filtrarPorSituacao(itens, "bem").map((i) => i.chave)).toEqual(["A", "B"]);
    expect(filtrarPorSituacao(itens, "atencao").map((i) => i.chave)).toEqual(["C"]);
    expect(filtrarPorSituacao(itens, "fora").map((i) => i.chave)).toEqual(["D"]);
  });
});

describe("ResumoPlacar", () => {
  const p = { itens, areas: ["FINANCEIRO"], mes: "2026-12" } as unknown as Parameters<typeof ResumoPlacar>[0]["p"];

  it("cada quadrado é um link que filtra a lista de metas", () => {
    render(<ResumoPlacar p={p} href="/painel/executivo?mes=2026-12" />);
    expect(screen.getByRole("link", { name: /Fora da meta/ })).toHaveAttribute("href", "/painel/executivo?mes=2026-12&situacao=fora#metas-filtradas");
    expect(screen.getByRole("link", { name: /No caminho/ })).toHaveAttribute("href", "/painel/executivo?mes=2026-12&situacao=bem#metas-filtradas");
    expect(screen.getByRole("link", { name: /Metas acompanhadas/ })).toHaveAttribute("href", "/painel/executivo?mes=2026-12&situacao=todas#metas-filtradas");
  });

  it("marca o quadrado escolhido", () => {
    render(<ResumoPlacar p={p} href="/painel/executivo?mes=2026-12" situacao="atencao" />);
    expect(screen.getByRole("link", { name: /Atenção/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: /Fora da meta/ })).not.toHaveAttribute("aria-current");
  });
});
