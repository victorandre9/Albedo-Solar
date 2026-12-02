import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { criarItem } from "./catalogo";
import { definirCarteiraCliente } from "./carteira";
import { criarLead, converterLead } from "./leads";
import {
  criarOrcamento, enviarOrcamento, aprovarInterno, aprovarPorLink, cancelarOrcamento, recusarInterno,
  registrarRetorno, verPropostaPublica, obterOrcamento,
} from "./orcamentos";
import { salvarRegraComissao, pagarComissoes, registrarMarco } from "./comissoes";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-05T12:00:00Z");

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa R", slug: "rr", dono: { nome: "Dono", email: "dono@rr.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@rr.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const carlos = await mk("Carlos", ["VENDEDOR_EXTERNO"]);
  const atend = await mk("Atend", ["ATENDENTE"]);
  const fin = await mk("Fin", ["FINANCEIRO"]);
  const tec = await mk("Tec", ["TECNICO"]);
  const cli = await criarCliente(dono, { nome: "Cliente R", tipo: "PF" });
  await definirCarteiraCliente(dono, cli.id, { donoId: carlos.usuarioId });
  const serv = await criarItem(dono, { tipo: "SERVICO", nome: "Serviço R", precoCentavos: 100_000 });
  await salvarRegraComissao(dono, { tipoVendedor: "EXTERNO", percentual: 10, percContrato: 100, percPagamento: 0, percConclusao: 0 });
  return { dono, carlos, atend, fin, tec, cli, serv };
}

async function enviado(c: Awaited<ReturnType<typeof cenario>>) {
  const o = await criarOrcamento(c.carlos, { clienteId: c.cli.id, titulo: "Venda R", opcoes: [{ nivel: "BASICA", nome: "B", itens: [{ itemCatalogoId: c.serv.id, quantidade: 1, precoUnitCentavos: 1 }] }] });
  await enviarOrcamento(c.carlos, o.id, t0);
  return { o, opcaoId: (await obterOrcamento(c.carlos, o.id)).opcoes[0].id };
}

describe("revisão da fase 3", () => {
  beforeEach(limparBanco);

  it("nota de retorno não aparece na proposta pública", async () => {
    const c = await cenario();
    const { o } = await enviado(c);
    await registrarRetorno(c.carlos, o.id, { proximoContatoEm: new Date(t0.getTime() + 5 * 86_400_000), nota: "aceita 10% de desconto" }, t0);
    const pub = await verPropostaPublica(o.tokenPublico, t0);
    expect(JSON.stringify(pub)).not.toContain("desconto");
    expect((await prisma.orcamento.findUniqueOrThrow({ where: { id: o.id } })).notasInternas).toContain("desconto");
  });

  it("preço do catálogo não pode ser trocado pelo vendedor; vendedor não aprova a própria venda", async () => {
    const c = await cenario();
    const { o, opcaoId } = await enviado(c);
    expect((await obterOrcamento(c.carlos, o.id)).opcoes[0].totais.totalCentavos).toBe(100_000);
    await expect(aprovarInterno(c.carlos, o.id, { opcaoId, nome: "X cliente", via: "TELEFONE" }, t0)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await aprovarInterno(c.dono, o.id, { opcaoId, nome: "X cliente", via: "TELEFONE" }, t0);
  });

  it("aprovado não volta a enviado nem vira recusado; cancelar aprovado estorna uma vez só", async () => {
    const c = await cenario();
    const { o } = await enviado(c);
    const op = (await obterOrcamento(c.carlos, o.id)).opcoes[0];
    await aprovarPorLink(o.tokenPublico, { opcaoId: op.id, nome: "Cliente" }, t0);
    await expect(enviarOrcamento(c.carlos, o.id, t0)).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(recusarInterno(c.carlos, o.id, "mudou de ideia")).rejects.toMatchObject({ codigo: "INVALIDO" });
    await pagarComissoes(c.fin, c.carlos.usuarioId, t0);
    await Promise.allSettled([cancelarOrcamento(c.dono, o.id, "desistiu A"), cancelarOrcamento(c.dono, o.id, "desistiu B")]);
    expect(await prisma.comissaoParcela.count({ where: { orcamentoId: o.id, status: "ESTORNO" } })).toBe(1);
  });

  it("pagamento simultâneo não paga duas vezes", async () => {
    const c = await cenario();
    const { o, opcaoId } = await enviado(c);
    await aprovarInterno(c.dono, o.id, { opcaoId, nome: "X cliente", via: "TELEFONE" }, t0);
    const r = await Promise.allSettled([pagarComissoes(c.fin, c.carlos.usuarioId, t0), pagarComissoes(c.fin, c.carlos.usuarioId, t0)]);
    const pagos = r.filter((x) => x.status === "fulfilled").map((x) => (x as PromiseFulfilledResult<number>).value);
    expect(pagos.reduce((a, b) => a + b, 0)).toBe(10_000);
    await expect(registrarMarco(c.carlos, o.id, "PAGAMENTO")).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("toda opção oferecida precisa de itens e total dentro do limite", async () => {
    const c = await cenario();
    await expect(criarOrcamento(c.carlos, { clienteId: c.cli.id, titulo: "Vazia", opcoes: [{ nivel: "BASICA", nome: "B", itens: [{ itemCatalogoId: c.serv.id, quantidade: 1 }] }, { nivel: "COMPLETA", nome: "C", itens: [] }] })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(criarOrcamento(c.carlos, { clienteId: c.cli.id, titulo: "Enorme", opcoes: [{ nivel: "BASICA", nome: "B", itens: [{ descricao: "X", quantidade: 100000, precoUnitCentavos: 2_000_000_000 }] }] })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("atendente não escolhe dono da carteira ao converter; cliente de outra carteira não é aceito", async () => {
    const c = await cenario();
    const l = await criarLead(c.atend, { nome: "Lead R", origem: "TELEFONE" });
    await expect(converterLead(c.atend, l.id, { donoId: c.fin.usuarioId })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(converterLead(c.dono, l.id, { donoId: c.tec.usuarioId })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("validade padrão vem do prazo da empresa", async () => {
    const c = await cenario();
    await prisma.prazo.updateMany({ where: { empresaId: c.dono.empresaId, chave: "orcamento.validade" }, data: { valor: 7 } });
    const o = await criarOrcamento(c.carlos, { clienteId: c.cli.id, titulo: "Validade", opcoes: [{ nivel: "BASICA", nome: "B", itens: [{ itemCatalogoId: c.serv.id, quantidade: 1 }] }] });
    expect(o.validadeDias).toBe(7);
  });
});
