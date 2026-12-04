import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { copiarMetasGerais, definirMetasGerais, detalheIndicador, metasGerais, placar } from "./placar";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00");

async function cenario(slug: string) {
  const r = await provisionarEmpresa({ nome: `Empresa ${slug}`, slug, dono: { nome: "Dono", email: `dono@${slug}.exemplo`, senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@${slug}.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  return { dono, fin: await mk("Fin", ["FINANCEIRO"]), gestor: await mk("Gestor", ["GESTOR_COMERCIAL"]), tec: await mk("Tec", ["TECNICO"]), eng: await mk("Eng", ["ENGENHEIRO"]), empresaId: r.empresa.id };
}

describe("placar de metas", () => {
  beforeEach(limparBanco);

  it("cada liderança vê só as áreas dela; técnico não vê", async () => {
    const c = await cenario("pa");
    const areas = async (ctx: Contexto) => (await placar(ctx, "2026-12", undefined, AGORA)).areas;
    expect(await areas(c.dono)).toEqual(["FINANCEIRO", "COMERCIAL", "OPERACAO", "DESPERDICIO"]);
    expect(await areas(c.fin)).toEqual(["FINANCEIRO", "DESPERDICIO"]);
    expect(await areas(c.gestor)).toEqual(["COMERCIAL"]);
    expect(await areas(c.eng)).toEqual(["OPERACAO", "DESPERDICIO"]);
    await expect(placar(c.tec, "2026-12", undefined, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(placar(c.gestor, "2026-12", ["FINANCEIRO"], AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("metas gerais: só diretoria define; zero remove; copia do mês anterior", async () => {
    const c = await cenario("pb");
    await expect(definirMetasGerais(c.fin, "2026-11", { RECEITA: 1 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(definirMetasGerais(c.dono, "2026-11", { MARGEM: 150 })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await definirMetasGerais(c.dono, "2026-11", { RECEITA: 500_000, MARGEM: 30, DESPESAS: 300_000, COMBUSTIVEL: 10_000 });
    await definirMetasGerais(c.dono, "2026-11", { COMBUSTIVEL: 0 });
    expect(await metasGerais(c.dono, "2026-11")).toEqual({ RECEITA: 500_000, MARGEM: 30, DESPESAS: 300_000 });
    await definirMetasGerais(c.dono, "2026-12", { RECEITA: 800_000 });
    expect(await copiarMetasGerais(c.dono, "2026-12")).toBe(2);
    expect(await metasGerais(c.dono, "2026-12")).toEqual({ RECEITA: 800_000, MARGEM: 30, DESPESAS: 300_000 });
  });

  it("realizado × meta nos 3 meses: financeiro, desperdício e operação", async () => {
    const c = await cenario("pc");
    const e = c.empresaId;
    await definirMetasGerais(c.dono, "2026-12", { RECEITA: 1_000_000, MARGEM: 40, DESPERDICIO: 50_000, RETRABALHO: 5, COMBUSTIVEL: 20_000 });
    const lanc = (tipo: "RECEITA" | "DESPESA", valor: number, comp: string) =>
      prisma.lancamento.create({ data: { empresaId: e, tipo, categoria: "Teste", descricao: "Teste", valorCentavos: valor, competencia: br(comp), criadoPorId: c.dono.usuarioId } });
    await lanc("RECEITA", 400_000, "2026-12-03");
    await lanc("DESPESA", 300_000, "2026-12-04");
    await lanc("RECEITA", 100_000, "2026-10-10");
    const cliente = await prisma.cliente.create({ data: { empresaId: e, nome: "Loja", tipo: "PJ", origem: "INDICACAO" } });
    const veiculo = await prisma.veiculo.create({ data: { empresaId: e, placa: "ABC1D23", modelo: "Van" } });
    await prisma.abastecimento.create({ data: { empresaId: e, veiculoId: veiculo.id, tecnicoId: c.tec.usuarioId, km: 100, litros: 40, valorCentavos: 25_000, em: br("2026-12-05") } });
    await prisma.manutencaoVeiculo.create({ data: { empresaId: e, veiculoId: veiculo.id, tipo: "AVARIA", descricao: "Retrovisor", valorCentavos: 30_000, em: br("2026-12-06"), registradoPor: c.dono.usuarioId } });
    await prisma.manutencaoVeiculo.create({ data: { empresaId: e, veiculoId: veiculo.id, tipo: "REVISAO", descricao: "Revisão", valorCentavos: 99_000, em: br("2026-12-06"), registradoPor: c.dono.usuarioId } });
    const os = (numero: number, tipo: "ATENDIMENTO" | "RETORNO_GARANTIA", concluida: string | null, extra: object = {}) =>
      prisma.ordemServico.create({ data: { empresaId: e, numero, tipo, titulo: "OS", clienteId: cliente.id, tecnicoId: c.tec.usuarioId, status: concluida ? "CONCLUIDA" : "AGENDADA", concluidaEm: concluida ? br(concluida) : null, criadoPorId: c.dono.usuarioId, ...extra } });
    const feitas = [];
    for (let i = 1; i <= 4; i++) feitas.push(await os(i, "ATENDIMENTO", "2026-12-0" + (i + 1)));
    // Retorno de uma OS de dezembro, dentro da janela de garantia: conta na OS de origem.
    await os(9, "RETORNO_GARANTIA", null, { osOrigemId: feitas[0].id, criadaEm: br("2026-12-08"), itens: { create: { empresaId: e, descricao: "Disjuntor", quantidade: 2, precoUnitCentavos: 0, custoUnitCentavos: 5_000 } } });

    const p = await placar(c.dono, "2026-12", undefined, AGORA);
    const item = (k: string) => p.itens.find((i) => i.chave === k)!;
    expect(item("RECEITA").serie.map((s) => s.realizado)).toEqual([100_000, 0, 400_000]);
    expect(item("RECEITA").serie.map((s) => s.meta)).toEqual([null, null, 1_000_000]);
    expect(item("MARGEM").atual.meta).toBeCloseTo(0.4);
    // dezembro: receita 400k; custos 300k + 25k + 30k + 99k = 454k
    expect(item("MARGEM").atual.realizado).toBeCloseTo((400_000 - 454_000) / 400_000);
    expect(item("MARGEM").atual.tom).toBe("perigo");
    expect(item("COMBUSTIVEL").atual.realizado).toBe(25_000);
    // desperdício = avaria 30k + material do retorno 10k (revisão não entra)
    expect(item("DESPERDICIO").atual.realizado).toBe(40_000);
    expect(p.desperdicio).toMatchObject({ retrabalhoCentavos: 10_000, retornos: 1, frotaEvitavelCentavos: 30_000 });
    expect(item("RETRABALHO").atual.realizado).toBeCloseTo(1 / 4);
    expect(item("RETRABALHO").atual.situacao).toBe("Acima do teto");
    expect(item("OS_CONCLUIDAS").atual.realizado).toBe(4);
    expect(item("OS_CONCLUIDAS").atual.situacao).toBe("Sem meta");

    // Detalhe: mesmo número do cartão, com os registros e subtotais que o formam.
    for (const k of ["RECEITA", "MARGEM", "COMBUSTIVEL", "DESPERDICIO", "RETRABALHO", "OS_CONCLUIDAS"]) {
      expect((await detalheIndicador(c.dono, k, "2026-12", AGORA)).realizado).toBeCloseTo(item(k).atual.realizado!);
    }
    const d = await detalheIndicador(c.dono, "DESPERDICIO", "2026-12", AGORA);
    expect(d.grupos.map((g) => [g.nome, g.valor])).toEqual([["Frota evitável", 30_000], ["Retrabalho (garantia)", 10_000]]);
    expect(d.linhas.find((l) => l.grupo === "Retrabalho (garantia)")).toMatchObject({ cliente: "Loja", referencia: "OS 9" });
    const dOs = await detalheIndicador(c.dono, "OS_CONCLUIDAS", "2026-12", AGORA);
    expect(dOs.clientes).toEqual([{ nome: "Loja", registros: 4, valor: 4 }]);
    expect(dOs.linhas[0].href).toMatch(/^\/ordens-de-servico\//);
    const out = await detalheIndicador(c.dono, "RECEITA", "2026-10", AGORA);
    expect(out.realizado).toBe(100_000);
  });

  it("detalhe respeita o perfil e o indicador", async () => {
    const c = await cenario("ph");
    await expect(detalheIndicador(c.gestor, "RECEITA", "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(detalheIndicador(c.tec, "LAUDOS", "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(detalheIndicador(c.dono, "XYZ", "2026-12", AGORA)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(detalheIndicador(c.dono, "RECEITA", "2026-13", AGORA)).rejects.toMatchObject({ codigo: "INVALIDO" });
    expect((await detalheIndicador(c.gestor, "VENDAS", "2026-12", AGORA)).linhas).toEqual([]);
  });

  it("detalhe: técnico vê só as OS dele; filtros e período livre", async () => {
    const c = await cenario("pi");
    const e = c.empresaId;
    const outro = await criarUsuario(c.dono, { nome: "Tec2", email: "tec2@pi.exemplo", senha: SENHA, perfis: ["TECNICO"] });
    const cliente = await prisma.cliente.create({ data: { empresaId: e, nome: "Loja", tipo: "PJ", origem: "INDICACAO" } });
    const os = (numero: number, tecnicoId: string, dia: string) =>
      prisma.ordemServico.create({ data: { empresaId: e, numero, tipo: "ATENDIMENTO", titulo: `OS ${numero}`, clienteId: cliente.id, tecnicoId, status: "CONCLUIDA", concluidaEm: br(dia), criadoPorId: c.dono.usuarioId } });
    await os(1, c.tec.usuarioId, "2026-12-02");
    await os(2, outro.id, "2026-12-03");
    await os(3, c.tec.usuarioId, "2026-11-20");
    await prisma.metaIndicador.create({ data: { empresaId: e, usuarioId: c.tec.usuarioId, mes: "2026-12", indicador: "OS_CONCLUIDAS", valor: 5 } });
    const meu = await detalheIndicador(c.tec, "OS_CONCLUIDAS", "2026-12", AGORA, { pessoa: outro.id });
    expect(meu.linhas.map((l) => l.referencia)).toEqual(["OS 1"]);
    expect(meu.proprio).toBe(true);
    expect(meu.meta).toBe(5); // meta individual do técnico
    await expect(detalheIndicador(c.tec, "RECEITA", "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const doOutro = await detalheIndicador(c.dono, "OS_CONCLUIDAS", "2026-12", AGORA, { pessoa: outro.id });
    expect(doOutro.linhas.map((l) => l.referencia)).toEqual(["OS 2"]);
    expect(doOutro.filtros).toEqual([{ campo: "pessoa", rotulo: "Tec2" }]);
    const periodo = await detalheIndicador(c.dono, "OS_CONCLUIDAS", { de: br("2026-11-15"), ate: br("2026-12-15"), rotulo: "X" }, AGORA);
    expect(periodo.realizado).toBe(3);
    await expect(detalheIndicador(c.dono, "OS_CONCLUIDAS", { de: br("2026-12-15"), ate: br("2026-11-15"), rotulo: "X" }, AGORA)).rejects.toMatchObject({ codigo: "INVALIDO" });
    // chamados: indicador só de detalhe, aberto ao atendente; não aparece no placar
    const p = await placar(c.dono, "2026-12", ["OPERACAO"], AGORA);
    expect(p.itens.map((i) => i.chave)).not.toContain("CHAMADOS");
    await expect(detalheIndicador(c.gestor, "CHAMADOS", "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    expect((await detalheIndicador(c.dono, "CHAMADOS", "2026-12", AGORA)).realizado).toBe(0);
  });

  it("não mistura empresas", async () => {
    const a = await cenario("pd");
    const b = await cenario("pe");
    await definirMetasGerais(b.dono, "2026-12", { RECEITA: 999 });
    await prisma.lancamento.create({ data: { empresaId: b.empresaId, tipo: "RECEITA", categoria: "X", descricao: "X", valorCentavos: 999, competencia: br("2026-12-02"), criadoPorId: b.dono.usuarioId } });
    const p = await placar(a.dono, "2026-12", ["FINANCEIRO"], AGORA);
    expect(p.itens.find((i) => i.chave === "RECEITA")!.atual).toMatchObject({ meta: null, realizado: 0 });
  });

  it("plantão: chamado que venceu sem ninguém chegar conta como fora do prazo; cancelado não conta", async () => {
    const c = await cenario("pg");
    const e = c.empresaId;
    const ch = (numero: number, prazo: string, extra: object) =>
      prisma.chamado.create({ data: { empresaId: e, numero, nomeContato: "X", telefone: "31999999999", endereco: "Rua", sintoma: "Sem luz", urgencia: "EMERGENCIA", atendenteId: c.dono.usuarioId, abertoEm: br("2026-12-10", "08:00"), prazoChegada: br("2026-12-10", prazo), ...extra } });
    await ch(1, "10:00", { status: "RESOLVIDO", chegadaEm: br("2026-12-10", "09:30") });
    await ch(2, "10:00", { status: "DESPACHADO" });
    await ch(3, "10:00", { status: "CANCELADO" });
    const p = await placar(c.dono, "2026-12", ["OPERACAO"], AGORA);
    expect(p.itens.find((i) => i.chave === "CHEGADA")!.atual.realizado).toBeCloseTo(0.5);
  });
});
