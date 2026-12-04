import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PainelDono as PainelDoDono, type DadosPainel } from "./PainelDono";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const vazio = { enviados: 0, aprovados: 0, taxa: null };
const DADOS: DadosPainel = {
  plantao: { atendidos: 4, mediaMin: 26, dentroDoPrazo: 0.75 },
  primeiraVisita: { taxa: 0.9, concluidas: 10 },
  receitaPorLinha: {
    porLinha: [
      { id: "a", nome: "Residencial", receitaCentavos: 500000, custoCentavos: 300000, rateioCentavos: 0, margem: 0.4, atendimentos: 5, ticketMedioCentavos: 100000 },
      { id: "b", nome: "Comercial", receitaCentavos: 200000, custoCentavos: 150000, rateioCentavos: 0, margem: 0.25, atendimentos: 2, ticketMedioCentavos: 100000 },
    ],
    receitaCentavos: 700000, custoCentavos: 450000, receitaSemLinhaCentavos: 0, margem: 0.36,
  },
  margemPorObra: [],
  produtividade: { taxa: 0.7, porTecnico: [] },
  horasExtras: { minutos: 600, centavos: 75000, semCustoHora: [], maior: null },
  frota: { mediaPorKmCentavos: 90, veiculos: [] },
  veiculosCaros: [],
  retrabalho: { taxa: 0.1, retornos: 1 },
  laudos: { vencidos: 0, ate30: 1, ate60: 2, ate90: 0, valorEmRiscoCentavos: 300000 },
  conversao: { geral: { enviados: 10, aprovados: 4, taxa: 0.4 }, porLinha: [{ nome: "Residencial", ...vazio }], porOrigem: [], porVendedor: [], porTipoVendedor: [] },
  origem: { leadsPorCanal: [{ nome: "GOOGLE", quantidade: 3 }], leadsPorBairro: [], vendasPorCanal: [] },
  orgaos: [],
  seguranca: { emDia: 2, total: 3, taxa: 0.67, pendentes: [{ nome: "Diego", faltando: ["NR-10"], epiVencendo: 0 }] },
};

describe("Painel do dono", () => {
  it("dados reais: título, linhas, indicadores e Decida hoje", () => {
    render(<PainelDoDono dados={DADOS} decida={[{ destaque: "2 OS", texto: "atrasadas", href: "/ordens-de-servico" }]} periodo={{ chave: "mes", rotulo: "Dezembro de 2026" }} exportar="/financeiro/exportar?p=mes" />);
    expect(screen.getByRole("heading", { level: 1, name: "Indicadores do período" })).toBeInTheDocument();
    expect(screen.queryByText("Dados de exemplo")).not.toBeInTheDocument();
    const linhas = screen.getAllByRole("table")[0];
    expect(within(linhas).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByText("2 de 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Exportar planilha" })).toHaveAttribute("href", "/financeiro/exportar?p=mes");
    const decida = screen.getByRole("region", { name: "Decida hoje" });
    expect(within(decida).getAllByRole("link")).toHaveLength(1);
  });

  it("sem pendências e sem exportar para quem não é do financeiro", () => {
    render(<PainelDoDono dados={DADOS} decida={[]} periodo={{ chave: "mes", rotulo: "Dezembro de 2026" }} />);
    expect(screen.getByText("Nada pendente agora.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Exportar planilha" })).not.toBeInTheDocument();
  });

  it("comparativo só com dado real do período anterior", () => {
    const { unmount } = render(<PainelDoDono dados={DADOS} decida={[]} periodo={{ chave: "mes", rotulo: "Dezembro de 2026" }} />);
    expect(screen.queryByText(/^em relação a /)).not.toBeInTheDocument();
    unmount();
    render(<PainelDoDono dados={DADOS} decida={[]} periodo={{ chave: "mes", rotulo: "Dezembro de 2026" }}
      comparativo={{ contra: "mesmo período de Novembro", receitaCentavos: 560000, margem: 0.3, plantao: { atendidos: 2, mediaMin: 30, dentroDoPrazo: 0.5 }, primeiraVisita: null, conversao: 0.5 }} />);
    // receita 7.000 vs 5.600 = +25%; plantão 75% vs 50% = +25 p.p.; conversão 40% vs 50% = −10 p.p.; 1ª visita sem base: sem chip
    expect(screen.getByText("+25%")).toBeInTheDocument();
    expect(screen.getByText("+25 p.p.")).toBeInTheDocument();
    expect(screen.getByText("−10 p.p.")).toBeInTheDocument();
    expect(screen.getAllByText("em relação a mesmo período de Novembro")).toHaveLength(3);
  });

  it("visual moderno: mesma informação, composição da referência", () => {
    render(<PainelDoDono estilo="moderno" dados={DADOS} decida={[]} periodo={{ chave: "mes", rotulo: "Dezembro de 2026" }} exportar="/financeiro/exportar?p=mes" />);
    expect(screen.getByRole("heading", { level: 1, name: "Desempenho" })).toBeInTheDocument();
    expect(screen.getByText("Visão executiva")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Exportar planilha" })).toHaveAttribute("href", "/financeiro/exportar?p=mes");
    // Receita com o anel da margem real (36%) e a chegada média em minutos.
    expect(screen.getByText("Margem geral 36%")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Margem geral: 36%" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Chegada média" })).toBeInTheDocument();
    expect(screen.getByText("75% dentro do prazo · 4 chamado(s)")).toBeInTheDocument();
    // Barra (clássico) e anel (moderno) ficam no HTML; o CSS mostra só o do visual atual.
    expect(screen.getAllByRole("img", { name: "Conversão de orçamentos: 40%" }).some((el) => el.querySelector("svg"))).toBe(true);
    expect(screen.getByRole("region", { name: "Performance operacional" })).toBeInTheDocument();
    // Período em menu suspenso, com todas as opções.
    const periodo = screen.getByRole("navigation", { name: "Período" });
    expect(within(periodo).getAllByRole("link").length).toBeGreaterThanOrEqual(3);
    // Tabelas e "Decida hoje" continuam.
    expect(screen.getByRole("region", { name: "Decida hoje" })).toBeInTheDocument();
    expect(within(screen.getAllByRole("table")[0]).getAllByRole("row")).toHaveLength(3);
  });
});
