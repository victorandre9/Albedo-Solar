import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente, buscarClientes, obterCliente } from "./clientes";
import { definirApoios, definirCarteiraCliente } from "./carteira";
import { criarLead, redistribuirVencidos, atenderLead, passarLead, converterLead, perderLead, listarLeads } from "./leads";
import { atualizarConfigEmpresa } from "./configuracao";
import type { Contexto } from "./contexto";
import type { Perfil } from "@/lib/perfis";

const SENHA = "senha-de-teste-123";
const MIN = 60_000;

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa C", slug: "cc", dono: { nome: "Dono", email: "dono@cc.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const novo = async (nome: string, perfis: Perfil[], extra: Record<string, unknown> = {}) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@cc.exemplo`, senha: SENHA, perfis });
    if (Object.keys(extra).length) await prisma.usuario.update({ where: { id: u.id }, data: extra });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const ana = await novo("Ana", ["VENDEDOR_INTERNO"]);
  const bia = await novo("Bia", ["VENDEDOR_INTERNO"]);
  const carlos = await novo("Carlos", ["VENDEDOR_EXTERNO"], { bairros: ["Savassi", "Funcionários"], linhasVenda: ["ENERGIA_SOLAR"] });
  const rafa = await novo("Rafa", ["VENDEDOR_EXTERNO"], { bairros: ["Pampulha"] });
  const tec = await novo("Tec", ["TECNICO"]);
  return { dono, ana, bia, carlos, rafa, tec, empresaId: r.empresa.id };
}

describe("carteira: quem vê quais clientes", () => {
  beforeEach(limparBanco);

  it("modo externo dono / interno apoia: externo vê só os seus, interno vê dos externos que apoia e os sem dono", async () => {
    const c = await cenario();
    await definirApoios(c.dono, c.ana.usuarioId, [c.carlos.usuarioId]);
    const doCarlos = await criarCliente(c.dono, { nome: "Do Carlos", tipo: "PF" });
    const doRafa = await criarCliente(c.dono, { nome: "Do Rafa", tipo: "PF" });
    await criarCliente(c.dono, { nome: "Sem Dono", tipo: "PF" });
    await definirCarteiraCliente(c.dono, doCarlos.id, { donoId: c.carlos.usuarioId });
    await definirCarteiraCliente(c.dono, doRafa.id, { donoId: c.rafa.usuarioId });
    const nomes = async (ctx: Contexto) => (await buscarClientes(ctx, {})).itens.map((x) => x.nome).sort();
    expect(await nomes(c.carlos)).toEqual(["Do Carlos"]);
    expect(await nomes(c.ana)).toEqual(["Do Carlos", "Sem Dono"]);
    expect(await nomes(c.bia)).toEqual(["Sem Dono"]);
    expect(await nomes(c.dono)).toHaveLength(3);
    await expect(obterCliente(c.carlos, doRafa.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });

  it("modo separadas: interno não vê carteira de externo mesmo apoiando", async () => {
    const c = await cenario();
    await atualizarConfigEmpresa(c.dono, { modoCarteira: "SEPARADAS", minutosRespostaLead: 10, minutosPromessaPlantao: 30 });
    await definirApoios(c.dono, c.ana.usuarioId, [c.carlos.usuarioId]);
    const x = await criarCliente(c.dono, { nome: "Do Carlos", tipo: "PF" });
    await definirCarteiraCliente(c.dono, x.id, { donoId: c.carlos.usuarioId });
    expect((await buscarClientes(c.ana, {})).itens).toHaveLength(0);
  });

  it("modo compartilhado: apoio com percentual vê o cliente; soma dos percentuais até 100", async () => {
    const c = await cenario();
    await atualizarConfigEmpresa(c.dono, { modoCarteira: "COMPARTILHADA", minutosRespostaLead: 10, minutosPromessaPlantao: 30 });
    const x = await criarCliente(c.dono, { nome: "Dividido", tipo: "PF" });
    await definirCarteiraCliente(c.dono, x.id, { donoId: c.carlos.usuarioId, apoios: [{ usuarioId: c.bia.usuarioId, percentual: 40 }] });
    expect((await buscarClientes(c.bia, {})).itens.map((i) => i.nome)).toEqual(["Dividido"]);
    await expect(
      definirCarteiraCliente(c.dono, x.id, { donoId: c.carlos.usuarioId, apoios: [{ usuarioId: c.bia.usuarioId, percentual: 120 }] }),
    ).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("só gestor/dono muda carteira; dono precisa ser vendedor da empresa", async () => {
    const c = await cenario();
    const x = await criarCliente(c.dono, { nome: "X cliente", tipo: "PF" });
    await expect(definirCarteiraCliente(c.ana, x.id, { donoId: c.ana.usuarioId })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(definirCarteiraCliente(c.dono, x.id, { donoId: c.tec.usuarioId })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});

describe("leads: distribuição e prazo de resposta", () => {
  beforeEach(limparBanco);
  const t0 = new Date("2026-12-02T12:00:00Z");

  it("rodízio entre vendedores que recebem leads, com prazo de resposta", async () => {
    const c = await cenario();
    const resp = [];
    for (let i = 0; i < 5; i++) {
      const l = await criarLead(c.dono, { nome: `L${i} lead`, origem: "WHATSAPP" }, t0);
      resp.push(l.responsavelId);
      expect(l.prazoResposta?.getTime()).toBe(t0.getTime() + 10 * MIN);
    }
    expect(new Set(resp.slice(0, 4)).size).toBe(4);
    expect(resp[4]).toBe(resp[0]);
  });

  it("por região usa os bairros do vendedor; sem região cai no rodízio", async () => {
    const c = await cenario();
    await prisma.empresa.update({ where: { id: c.empresaId }, data: { modoDistribuicao: "REGIAO" } });
    expect((await criarLead(c.dono, { nome: "Na Savassi", origem: "GOOGLE", bairro: "savassi" }, t0)).responsavelId).toBe(c.carlos.usuarioId);
    expect((await criarLead(c.dono, { nome: "Na Pampulha", origem: "GOOGLE", bairro: "Pampulha" }, t0)).responsavelId).toBe(c.rafa.usuarioId);
    expect((await criarLead(c.dono, { nome: "Longe Daqui", origem: "GOOGLE", bairro: "Contagem" }, t0)).responsavelId).toBeTruthy();
  });

  it("por linha usa as linhas do vendedor", async () => {
    const c = await cenario();
    await prisma.empresa.update({ where: { id: c.empresaId }, data: { modoDistribuicao: "LINHA" } });
    const solar = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: c.empresaId, tipo: "ENERGIA_SOLAR" } });
    expect((await criarLead(c.dono, { nome: "Quer solar", origem: "SITE", linhaId: solar.id }, t0)).responsavelId).toBe(c.carlos.usuarioId);
  });

  it("sem resposta no prazo passa para o próximo; respondido não passa", async () => {
    const c = await cenario();
    const a = await criarLead(c.dono, { nome: "Vai passar", origem: "WHATSAPP" }, t0);
    const b = await criarLead(c.dono, { nome: "Respondido", origem: "WHATSAPP" }, t0);
    const ctxB = [c.ana, c.bia, c.carlos, c.rafa].find((x) => x.usuarioId === b.responsavelId)!;
    await atenderLead(ctxB, b.id, new Date(t0.getTime() + 2 * MIN));
    const n = await redistribuirVencidos(c.empresaId, new Date(t0.getTime() + 11 * MIN));
    expect(n).toBe(1);
    const depois = await prisma.lead.findUniqueOrThrow({ where: { id: a.id }, include: { eventos: true } });
    expect(depois.responsavelId).not.toBe(a.responsavelId);
    expect(depois.prazoResposta?.getTime()).toBe(t0.getTime() + 21 * MIN);
    expect(depois.eventos.map((e) => e.tipo)).toContain("REPASSADO");
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: b.id } })).responsavelId).toBe(b.responsavelId);
  });

  it("vendedor vê só os próprios leads e só o responsável atende", async () => {
    const c = await cenario();
    const l = await criarLead(c.dono, { nome: "Do rodízio", origem: "TELEFONE" }, t0);
    const outro = [c.ana, c.bia, c.carlos, c.rafa].find((x) => x.usuarioId !== l.responsavelId)!;
    expect(await listarLeads(outro, {})).toHaveLength(0);
    await expect(atenderLead(outro, l.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    expect(await listarLeads(c.dono, {})).toHaveLength(1);
  });

  it("passar manualmente, converter em cliente com dono e perder com motivo", async () => {
    const c = await cenario();
    const l = await criarLead(c.dono, { nome: "Maria Lead", origem: "WHATSAPP", whatsapp: "31999990000", bairro: "Savassi" }, t0);
    await passarLead(c.dono, l.id, c.ana.usuarioId);
    await expect(converterLead(c.ana, l.id, { donoId: c.carlos.usuarioId })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const cliente = await converterLead(c.dono, l.id, { donoId: c.carlos.usuarioId });
    expect(cliente).toMatchObject({ nome: "Maria Lead", whatsapp: "31999990000", donoId: c.carlos.usuarioId, origem: "WHATSAPP" });
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l.id } })).status).toBe("CONVERTIDO");
    const l2 = await criarLead(c.dono, { nome: "Sumiu Lead", origem: "GOOGLE" }, t0);
    await expect(perderLead(c.dono, l2.id, "")).rejects.toMatchObject({ codigo: "INVALIDO" });
    await perderLead(c.dono, l2.id, "Preço");
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: l2.id } })).status).toBe("PERDIDO");
  });

  it("técnico não cria lead", async () => {
    const c = await cenario();
    await expect(criarLead(c.tec, { nome: "X lead", origem: "WHATSAPP" })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});

describe("configuração comercial", () => {
  beforeEach(limparBanco);

  it("gestor configura bairros/linhas/recebe leads e a regra de distribuição", async () => {
    const c = await cenario();
    const { configurarVendedor, definirDistribuicao, listarVendedores } = await import("./carteira");
    await configurarVendedor(c.dono, c.ana.usuarioId, { bairros: ["Sion", "Sion"], linhasVenda: ["RESIDENCIAL"], recebeLeads: false });
    await definirDistribuicao(c.dono, "REGIAO");
    const ana = (await listarVendedores(c.dono)).find((v) => v.id === c.ana.usuarioId)!;
    expect(ana).toMatchObject({ bairros: ["Sion"], linhasVenda: ["RESIDENCIAL"], recebeLeads: false });
    await expect(configurarVendedor(c.dono, c.tec.usuarioId, { bairros: [], linhasVenda: [], recebeLeads: true })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(definirDistribuicao(c.ana, "LINHA")).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});
