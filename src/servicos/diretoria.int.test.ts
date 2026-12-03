import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { pessoasEFrota, visaoExecutiva } from "./diretoria";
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
  const fin = await mk("Fin", ["FINANCEIRO"]);
  const vend = await mk("Carlos", ["VENDEDOR_EXTERNO"]);
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Loja", tipo: "PJ", origem: "INDICACAO" } });
  return { dono, fin, vend, cliente, empresaId: r.empresa.id };
}

describe("visão executiva", () => {
  beforeEach(limparBanco);

  it("junta vendas × meta, resultado, recorrente, obras, vencidas e fluxo previsto", async () => {
    const c = await cenario("ex");
    const e = c.empresaId;
    const linha = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: e } });
    await prisma.meta.create({ data: { empresaId: e, vendedorId: c.vend.usuarioId, mes: "2026-12", valorCentavos: 1_000_000 } });
    const o = await prisma.orcamento.create({
      data: {
        empresaId: e, numero: 1, clienteId: c.cliente.id, vendedorId: c.vend.usuarioId, titulo: "Venda", tokenPublico: "tk-1", status: "APROVADO", enviadoEm: br("2026-12-02"), aprovadoEm: br("2026-12-03"),
        opcoes: { create: { empresaId: e, nivel: "RECOMENDADA", nome: "Opção", itens: { create: { empresaId: e, descricao: "Serviço", quantidade: 1, precoUnitCentavos: 400_000, custoUnitCentavos: 0 } } } },
      },
      include: { opcoes: true },
    });
    await prisma.orcamento.update({ where: { id: o.id }, data: { opcaoAprovadaId: o.opcoes[0].id } });
    // Receita e despesa manuais: novembro e dezembro.
    const lanc = (tipo: "RECEITA" | "DESPESA", valor: number, comp: string, venc: string | null, pago: boolean) =>
      prisma.lancamento.create({ data: { empresaId: e, tipo, categoria: "Teste", descricao: "Teste", valorCentavos: valor, competencia: br(comp), vencimento: venc ? br(venc) : null, pagoEm: pago ? br(comp) : null, criadoPorId: c.dono.usuarioId } });
    await lanc("RECEITA", 200_000, "2026-11-10", null, true);
    await lanc("RECEITA", 300_000, "2026-12-05", "2026-12-10", false); // vencida a receber
    await lanc("DESPESA", 100_000, "2026-12-05", "2026-12-12", false); // vencida a pagar
    await lanc("DESPESA", 50_000, "2026-12-20", "2027-01-20", false); // 31–60 dias
    await prisma.contrato.create({ data: { empresaId: e, numero: 1, clienteId: c.cliente.id, titulo: "Manutenção", escopo: "Revisão", valorMensalCentavos: 80_000, inicio: br("2026-10-01"), proximaVisita: br("2027-01-05"), criadoPorId: c.dono.usuarioId } });
    await prisma.projeto.create({ data: { empresaId: e, numero: 1, clienteId: c.cliente.id, linhaId: linha.id, titulo: "Obra", valorCentavos: 2_000_000, previsaoEntrega: br("2026-12-01") } });

    await expect(visaoExecutiva(c.vend, "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const v = await visaoExecutiva(c.fin, "2026-12", AGORA);
    expect(v.vendas.meta).toBe(1_000_000);
    expect(v.vendas.realizado).toBe(400_000);
    expect(v.serie.map((s) => s.mes)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(v.serie[1].receitaCentavos).toBe(280_000); // 200k manual + 80k do contrato
    // dezembro até hoje: 300k manual + 80k do contrato; custo 100k (a de 20/12 ainda não aconteceu)
    expect(v.resultado.receitaCentavos).toBe(380_000);
    expect(v.resultado.custoCentavos).toBe(100_000);
    expect(v.resultado.variacaoReceita).toBeCloseTo(100_000 / 280_000);
    expect(v.recorrente).toEqual({ contratos: 1, mensalCentavos: 80_000 });
    expect(v.obras).toEqual({ ativas: 1, carteiraCentavos: 2_000_000, atrasadas: 1 });
    expect(v.vencidas.receber).toEqual({ quantidade: 1, valorCentavos: 300_000 });
    expect(v.vencidas.pagar).toEqual({ quantidade: 1, valorCentavos: 100_000 });
    expect(v.fluxo[0].entradasCentavos).toBe(2_080_000); // contrato + obra atrasada a entregar
    expect(v.fluxo[0].obrasCentavos).toBe(2_000_000);
    expect(v.fluxo[1].saidasCentavos).toBe(50_000);
    expect(v.fluxo[1].saldoCentavos).toBe(30_000);
  });

  it("não mistura empresas", async () => {
    const a = await cenario("aa");
    const b = await cenario("bb");
    await prisma.lancamento.create({ data: { empresaId: b.empresaId, tipo: "RECEITA", categoria: "X", descricao: "X", valorCentavos: 999, competencia: br("2026-12-02"), vencimento: br("2026-12-03"), criadoPorId: b.dono.usuarioId } });
    const v = await visaoExecutiva(a.dono, "2026-12", AGORA);
    expect(v.resultado.receitaCentavos).toBe(0);
    expect(v.vencidas.receber.quantidade).toBe(0);
  });

  it("pessoas e frota: treinamento vencido, NR10 em dia e veículo bloqueado (só diretoria)", async () => {
    const c = await cenario("pf");
    const e = c.empresaId;
    const tec = await criarUsuario(c.dono, { nome: "Tec", email: "tec@pf.exemplo", senha: SENHA, perfis: ["TECNICO"] });
    const t = (tipo: string, ate: string) => prisma.treinamento.create({ data: { empresaId: e, usuarioId: tec.id, tipo, realizadoEm: br("2024-01-01"), validoAte: br(ate), registradoPor: c.dono.usuarioId } });
    await t("NR10", "2026-01-01");
    await t("NR10", "2027-06-01"); // renovado: vale o último
    await t("NR35", "2026-12-01"); // vencido
    await prisma.veiculo.create({ data: { empresaId: e, placa: "AAA1A11", modelo: "Van", bloqueado: true, vencimentoSeguro: br("2026-12-20") } });
    await expect(pessoasEFrota(c.fin, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const r = await pessoasEFrota(c.dono, AGORA);
    expect(r).toMatchObject({ tecnicos: 1, nr10EmDia: 1, treinamentosVencidos: 1, treinamentosVencendo: 0, veiculosParados: 1, documentosVencendo: 1 });
  });
});
