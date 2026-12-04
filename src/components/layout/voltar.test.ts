import { describe, expect, it } from "vitest";
import { destinoVoltar, mostrarVoltar } from "./voltar";

describe("botão voltar", () => {
  it("sem histórico, sobe um nível na rota", () => {
    expect(destinoVoltar("/ordens-de-servico/abc", "/painel")).toBe("/ordens-de-servico");
    expect(destinoVoltar("/tecnico/desempenho", "/tecnico")).toBe("/tecnico");
    expect(destinoVoltar("/financeiro", "/painel")).toBe("/painel");
  });
  it("detalhe do indicador volta ao início, não a uma rota que não existe", () => {
    expect(destinoVoltar("/painel/detalhe/VENDAS", "/painel")).toBe("/painel");
    expect(destinoVoltar("/tecnico/detalhe/OS_CONCLUIDAS", "/tecnico")).toBe("/tecnico");
  });
  it("some na tela inicial", () => {
    expect(mostrarVoltar("/tecnico", ["/tecnico"])).toBe(false);
    expect(mostrarVoltar("/tecnico/", ["/tecnico"])).toBe(false);
    expect(mostrarVoltar("/tecnico/agenda", ["/tecnico"])).toBe(true);
  });
});
