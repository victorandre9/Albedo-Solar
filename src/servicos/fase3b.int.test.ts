import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { criarItem } from "./catalogo";
import { definirCarteiraCliente } from "./carteira";
import { listarLinhas } from "./configuracao";
import {
  criarOrcamento, enviarOrcamento, aprovarPorLink, verPropostaPublica, recusarPorLink, aprovarInterno,
  cancelarOrcamento, listarOrcamentos, orcamentosPendentes, registrarRetorno, obterOrcamento,
} from "./orcamentos";
import { criarNegocio, moverNegocio, funil, encerrarNegocio } from "./negocios";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const DIA = 86_400_000;
const t0 = new Date("2026-12-01T12:00:00Z");

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa O", slug: "oo", dono: { nome: "Dono", email: "dono@oo.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const u = await criarUsuario(dono, { nome: "Carlos", email: "carlos@oo.exemplo", senha: SENHA, perfis: ["VENDEDOR_EXTERNO"] });
  const u2 = await criarUsuario(dono, { nome: "Rafa", email: "rafa@oo.exemplo", senha: SENHA, perfis: ["VENDEDOR_EXTERNO"] });
  const carlos: Contexto = { ...dono, usuarioId: u.id, perfis: ["VENDEDOR_EXTERNO"], nome: "Carlos" };
  const rafa: Contexto = { ...dono, usuarioId: u2.id, perfis: ["VENDEDOR_EXTERNO"], nome: "Rafa" };
  const cliente = await criarCliente(dono, { nome: "Cliente Um", tipo: "PF", imovel: { logradouro: "Rua A", bairro: "Sion", cidade: "BH", uf: "MG" } });
  await definirCarteiraCliente(dono, cliente.id, { donoId: carlos.usuarioId });
  const serv = await criarItem(dono, { tipo: "SERVICO", nome: "Trocar disjuntor", precoCentavos: 18000, custoCentavos: 6000 });
  const prod = await criarItem(dono, { tipo: "PRODUTO", nome: "Disjuntor", precoCentavos: 6500, custoCentavos: 3200 });
  const linhas = await listarLinhas(dono);
  return { dono, carlos, rafa, cliente, serv, prod, linhas };
}

function tresOpcoes(servId: string, prodId: string) {
  return [
    { nivel: "BASICA" as const, nome: "Básica", itens: [{ itemCatalogoId: servId, quantidade: 1 }] },
    { nivel: "RECOMENDADA" as const, nome: "Recomendada", itens: [{ itemCatalogoId: servId, quantidade: 1 }, { itemCatalogoId: prodId, quantidade: 1 }] },
    { nivel: "COMPLETA" as const, nome: "Completa", itens: [{ itemCatalogoId: servId, quantidade: 1 }, { itemCatalogoId: prodId, quantidade: 2 }, { descricao: "Revisão do quadro", quantidade: 1, precoUnitCentavos: 9000 }] },
  ];
}

describe("orçamentos", () => {
  beforeEach(limparBanco);

  it("cria em 3 opções com preço/custo do catálogo, numeração sequencial e token", async () => {
    const c = await cenario();
    const o = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Quadro", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    const o2 = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Outro", opcoes: tresOpcoes(c.serv.id, c.prod.id).slice(0, 1) });
    expect([o.numero, o2.numero]).toEqual([1, 2]);
    expect(o.tokenPublico.length).toBeGreaterThanOrEqual(32);
    const f = await obterOrcamento(c.carlos, o.id);
    const completa = f.opcoes.find((x) => x.nivel === "COMPLETA")!;
    expect(completa.totais.totalCentavos).toBe(18000 + 13000 + 9000);
    expect(completa.totais.custoCentavos).toBe(6000 + 6400);
    expect(f.status).toBe("RASCUNHO");
  });

  it("não orça cliente fora da carteira nem item de outra empresa; precisa de ao menos uma opção com item", async () => {
    const c = await cenario();
    await expect(criarOrcamento(c.rafa, { clienteId: c.cliente.id, titulo: "Xis", opcoes: tresOpcoes(c.serv.id, c.prod.id) })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Xis", opcoes: [] })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Xis", opcoes: [{ nivel: "BASICA", nome: "B", itens: [{ itemCatalogoId: "nao-existe", quantidade: 1 }] }] })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("envio agenda retorno pelo prazo de follow-up; pendentes por idade; retorno reagenda", async () => {
    const c = await cenario();
    const o = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Quadro", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    await enviarOrcamento(c.carlos, o.id, t0);
    const e = await prisma.orcamento.findUniqueOrThrow({ where: { id: o.id } });
    expect(e.status).toBe("ENVIADO");
    expect(e.proximoContatoEm?.getTime()).toBe(t0.getTime() + 3 * DIA);
    const p = await orcamentosPendentes(c.carlos, new Date(t0.getTime() + 4 * DIA));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ diasSemRetorno: 4, atrasado: true });
    await registrarRetorno(c.carlos, o.id, { proximoContatoEm: new Date(t0.getTime() + 10 * DIA), nota: "Ligar segunda" }, new Date(t0.getTime() + 4 * DIA));
    expect((await orcamentosPendentes(c.carlos, new Date(t0.getTime() + 5 * DIA)))[0].atrasado).toBe(false);
    expect(await orcamentosPendentes(c.rafa, t0)).toHaveLength(0);
  });

  it("link público mostra proposta sem custo e aprova uma opção uma vez só", async () => {
    const c = await cenario();
    const o = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Quadro", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    await expect(verPropostaPublica(o.tokenPublico)).resolves.toBeNull();
    await enviarOrcamento(c.carlos, o.id, t0);
    const pub = await verPropostaPublica(o.tokenPublico, new Date(t0.getTime() + DIA));
    expect(pub).not.toBeNull();
    expect(JSON.stringify(pub)).not.toMatch(/custo/i);
    const rec = pub!.opcoes.find((x) => x.nivel === "RECOMENDADA")!;
    await aprovarPorLink(o.tokenPublico, { opcaoId: rec.id, nome: "Cliente Um" }, new Date(t0.getTime() + DIA));
    const ap = await prisma.orcamento.findUniqueOrThrow({ where: { id: o.id } });
    expect(ap).toMatchObject({ status: "APROVADO", opcaoAprovadaId: rec.id, aprovadoPorNome: "Cliente Um", aprovadoVia: "LINK" });
    await expect(aprovarPorLink(o.tokenPublico, { opcaoId: rec.id, nome: "De novo" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("link vencido não aprova; token errado não acha; opção de outro orçamento recusada", async () => {
    const c = await cenario();
    const o = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Quadro", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    const o2 = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Quadro 2", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    await enviarOrcamento(c.carlos, o.id, t0);
    const outra = (await obterOrcamento(c.carlos, o2.id)).opcoes[0];
    await expect(aprovarPorLink(o.tokenPublico, { opcaoId: outra.id, nome: "Fulano" }, t0)).rejects.toMatchObject({ codigo: "INVALIDO" });
    const op = (await obterOrcamento(c.carlos, o.id)).opcoes[0];
    await expect(aprovarPorLink(o.tokenPublico, { opcaoId: op.id, nome: "Fulano" }, new Date(t0.getTime() + 20 * DIA))).rejects.toMatchObject({ codigo: "INVALIDO" });
    expect(await verPropostaPublica("token-que-nao-existe")).toBeNull();
  });

  it("recusa pelo link com motivo; aprovação interna; cancelamento; visibilidade", async () => {
    const c = await cenario();
    const a = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Alfa", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    const b = await criarOrcamento(c.carlos, { clienteId: c.cliente.id, titulo: "Beta", opcoes: tresOpcoes(c.serv.id, c.prod.id) });
    await enviarOrcamento(c.carlos, a.id, t0);
    await enviarOrcamento(c.carlos, b.id, t0);
    await recusarPorLink(a.tokenPublico, "Achei caro", t0);
    expect((await prisma.orcamento.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("RECUSADO");
    const op = (await obterOrcamento(c.carlos, b.id)).opcoes[0];
    await aprovarInterno(c.carlos, b.id, { opcaoId: op.id, via: "ASSINATURA", nome: "Cliente Um" }, t0);
    await cancelarOrcamento(c.dono, b.id, "Cliente desistiu");
    expect((await prisma.orcamento.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("CANCELADO");
    expect(await listarOrcamentos(c.rafa, {})).toHaveLength(0);
    expect(await listarOrcamentos(c.carlos, {})).toHaveLength(2);
    await expect(obterOrcamento(c.rafa, a.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });
});

describe("funil de projetos", () => {
  beforeEach(limparBanco);

  it("cria na primeira etapa, move só para etapas da linha e agrupa por etapa", async () => {
    const c = await cenario();
    const solar = c.linhas.find((l) => l.tipo === "ENERGIA_SOLAR")!;
    const cemig = c.linhas.find((l) => l.tipo === "PADRAO_CEMIG")!;
    const n = await criarNegocio(c.carlos, { clienteId: c.cliente.id, linhaId: solar.id, titulo: "Solar 8 kWp", valorCentavos: 3_200_000 });
    expect(n.etapaId).toBe(solar.etapas[0].id);
    await moverNegocio(c.carlos, n.id, solar.etapas[3].id);
    await expect(moverNegocio(c.carlos, n.id, cemig.etapas[0].id)).rejects.toMatchObject({ codigo: "INVALIDO" });
    const f = await funil(c.carlos, solar.id);
    expect(f.etapas[3].negocios.map((x) => x.titulo)).toEqual(["Solar 8 kWp"]);
    expect(f.etapas[3].valorCentavos).toBe(3_200_000);
    await encerrarNegocio(c.carlos, n.id, { status: "PERDIDO", motivo: "Crédito negado" });
    expect((await funil(c.carlos, solar.id)).etapas[3].negocios).toHaveLength(0);
    await expect(encerrarNegocio(c.carlos, n.id, { status: "PERDIDO" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("funil só para linhas de projeto; vendedor vê só os seus", async () => {
    const c = await cenario();
    const resid = c.linhas.find((l) => l.tipo === "RESIDENCIAL")!;
    const solar = c.linhas.find((l) => l.tipo === "ENERGIA_SOLAR")!;
    await expect(criarNegocio(c.carlos, { clienteId: c.cliente.id, linhaId: resid.id, titulo: "X neg" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await criarNegocio(c.carlos, { clienteId: c.cliente.id, linhaId: solar.id, titulo: "Do Carlos" });
    const total = (f: Awaited<ReturnType<typeof funil>>) => f.etapas.reduce((t, e) => t + e.negocios.length, 0);
    expect(total(await funil(c.rafa, solar.id))).toBe(0);
    expect(total(await funil(c.dono, solar.id))).toBe(1);
  });
});
