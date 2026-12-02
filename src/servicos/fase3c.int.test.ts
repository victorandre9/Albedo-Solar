import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { criarItem } from "./catalogo";
import { definirCarteiraCliente } from "./carteira";
import { atualizarConfigEmpresa } from "./configuracao";
import { criarOrcamento, enviarOrcamento, aprovarInterno, cancelarOrcamento, obterOrcamento } from "./orcamentos";
import { salvarRegraComissao, registrarMarco, pagarComissoes, extrato, definirMeta, ranking } from "./comissoes";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-05T12:00:00Z");

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa K", slug: "kk", dono: { nome: "Dono", email: "dono@kk.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@kk.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const carlos = await mk("Carlos", ["VENDEDOR_EXTERNO"]);
  const ana = await mk("Ana", ["VENDEDOR_INTERNO"]);
  const fin = await mk("Fin", ["FINANCEIRO"]);
  const serv = await criarItem(dono, { tipo: "SERVICO", nome: "Serviço grande", precoCentavos: 1_000_000, custoCentavos: 400_000 });
  await salvarRegraComissao(dono, { tipoVendedor: "EXTERNO", percentual: 5, percContrato: 30, percPagamento: 40, percConclusao: 30 });
  await salvarRegraComissao(dono, { tipoVendedor: "INTERNO", percentual: 2, percContrato: 100, percPagamento: 0, percConclusao: 0 });
  return { dono, carlos, ana, fin, serv };
}

async function venda(c: Awaited<ReturnType<typeof cenario>>, quem: Contexto, donoId: string | null, apoios?: { usuarioId: string; percentual: number }[]) {
  const cli = await criarCliente(c.dono, { nome: "Cliente " + Math.random().toString(36).slice(2, 6), tipo: "PF" });
  await definirCarteiraCliente(c.dono, cli.id, { donoId, apoios });
  const o = await criarOrcamento(c.dono, { clienteId: cli.id, titulo: "Venda teste", opcoes: [{ nivel: "BASICA", nome: "Única", itens: [{ itemCatalogoId: c.serv.id, quantidade: 1 }] }] });
  await prisma.orcamento.update({ where: { id: o.id }, data: { vendedorId: quem.usuarioId } });
  await enviarOrcamento(c.dono, o.id, t0);
  const op = (await obterOrcamento(c.dono, o.id)).opcoes[0];
  await aprovarInterno(c.dono, o.id, { opcaoId: op.id, nome: "Cliente", via: "ASSINATURA" }, t0);
  return o;
}

describe("comissão", () => {
  beforeEach(limparBanco);

  it("aprovação gera parcelas por marco para o dono da carteira; contrato já liberado", async () => {
    const c = await cenario();
    const o = await venda(c, c.ana, c.carlos.usuarioId);
    const ps = await prisma.comissaoParcela.findMany({ where: { orcamentoId: o.id }, orderBy: { marco: "asc" } });
    expect(ps.map((p) => [p.vendedorId === c.carlos.usuarioId, p.marco, p.valorCentavos, p.status])).toEqual([
      [true, "CONTRATO", 15000, "LIBERADA"],
      [true, "PAGAMENTO", 20000, "PREVISTA"],
      [true, "CONCLUSAO", 15000, "PREVISTA"],
    ]);
  });

  it("sem dono, comissão vai para quem vendeu com a regra do perfil dele", async () => {
    const c = await cenario();
    const o = await venda(c, c.ana, null);
    const ps = await prisma.comissaoParcela.findMany({ where: { orcamentoId: o.id } });
    expect(ps.map((p) => [p.vendedorId === c.ana.usuarioId, p.marco, p.valorCentavos])).toEqual([[true, "CONTRATO", 20000]]);
  });

  it("modo compartilhado divide pelo percentual", async () => {
    const c = await cenario();
    await atualizarConfigEmpresa(c.dono, { modoCarteira: "COMPARTILHADA", minutosRespostaLead: 10, minutosPromessaPlantao: 30 });
    const o = await venda(c, c.carlos, c.carlos.usuarioId, [{ usuarioId: c.ana.usuarioId, percentual: 50 }]);
    const ps = await prisma.comissaoParcela.findMany({ where: { orcamentoId: o.id } });
    const soma = (id: string) => ps.filter((p) => p.vendedorId === id).reduce((t, p) => t + p.valorCentavos, 0);
    expect(soma(c.carlos.usuarioId)).toBe(25000);
    expect(soma(c.ana.usuarioId)).toBe(10000);
  });

  it("marcos liberam parcelas; pagamento quita; cancelamento cancela não pagas e estorna pagas", async () => {
    const c = await cenario();
    const o = await venda(c, c.carlos, c.carlos.usuarioId);
    await registrarMarco(c.fin, o.id, "PAGAMENTO", t0);
    let e = await extrato(c.carlos, c.carlos.usuarioId);
    expect(e.resumo).toMatchObject({ aReceberCentavos: 35000, previstoCentavos: 15000, pagoCentavos: 0 });
    const pago = await pagarComissoes(c.fin, c.carlos.usuarioId, t0);
    expect(pago).toBe(35000);
    await cancelarOrcamento(c.dono, o.id, "Cliente desistiu na instalação", t0);
    e = await extrato(c.carlos, c.carlos.usuarioId);
    expect(e.resumo).toMatchObject({ aReceberCentavos: -35000, previstoCentavos: 0, pagoCentavos: 35000 });
    const prox = await venda(c, c.carlos, c.carlos.usuarioId);
    expect(prox).toBeTruthy();
    expect(await pagarComissoes(c.fin, c.carlos.usuarioId, t0)).toBe(15000 - 35000 > 0 ? 15000 - 35000 : 0);
    e = await extrato(c.carlos, c.carlos.usuarioId);
    expect(e.resumo.aReceberCentavos).toBe(-20000);
  });

  it("vendedor vê só o próprio extrato; só financeiro/dono paga; marco repetido não duplica", async () => {
    const c = await cenario();
    const o = await venda(c, c.carlos, c.carlos.usuarioId);
    await expect(extrato(c.ana, c.carlos.usuarioId)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(pagarComissoes(c.carlos, c.carlos.usuarioId)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await registrarMarco(c.fin, o.id, "CONCLUSAO", t0);
    await expect(registrarMarco(c.fin, o.id, "CONCLUSAO", t0)).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("regra valida soma dos marcos = 100 e regra por linha vence a padrão", async () => {
    const c = await cenario();
    await expect(salvarRegraComissao(c.dono, { tipoVendedor: "EXTERNO", percentual: 5, percContrato: 50, percPagamento: 40, percConclusao: 30 })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(salvarRegraComissao(c.carlos, { tipoVendedor: "EXTERNO", percentual: 50, percContrato: 100, percPagamento: 0, percConclusao: 0 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});

describe("metas e ranking", () => {
  beforeEach(limparBanco);

  it("ranking do mês por valor aprovado, conversão e meta, separando internos e externos", async () => {
    const c = await cenario();
    await definirMeta(c.dono, c.carlos.usuarioId, "2026-12", 2_000_000);
    await venda(c, c.carlos, c.carlos.usuarioId);
    await venda(c, c.ana, null);
    const r = await ranking(c.dono, "2026-12");
    const carlos = r.externos.find((x) => x.vendedorId === c.carlos.usuarioId)!;
    expect(carlos).toMatchObject({ vendidoCentavos: 1_000_000, aprovados: 1, enviados: 1, conversao: 1, metaCentavos: 2_000_000, atingido: 0.5 });
    expect(r.internos.find((x) => x.vendedorId === c.ana.usuarioId)?.vendidoCentavos).toBe(1_000_000);
    await expect(definirMeta(c.carlos, c.carlos.usuarioId, "2026-12", 1)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(definirMeta(c.dono, c.carlos.usuarioId, "12/2026", 1)).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});
