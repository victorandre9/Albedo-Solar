import { beforeEach, describe, expect, it } from "vitest";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import type { Contexto } from "./contexto";
import { criarCliente, atualizarCliente, buscarClientes, obterCliente, criarImovel, atualizarImovel } from "./clientes";
import { criarItem, atualizarItem, listarItens, definirComposicao, obterItem } from "./catalogo";
import { listarLinhas } from "./configuracao";

const SENHA = "senha-de-teste-123";

async function empresa(slug = "gs") {
  const r = await provisionarEmpresa({ nome: "Empresa " + slug, slug, dono: { nome: "Dono", email: `dono@${slug}.exemplo`, senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  return { dono, como: (...perfis: Contexto["perfis"]) => ({ ...dono, perfis }) };
}

const endereco = { logradouro: "Rua A", numero: "10", bairro: "Savassi", cidade: "Belo Horizonte", uf: "MG" };

describe("clientes e imóveis", () => {
  beforeEach(limparBanco);

  it("cria cliente com primeiro imóvel; documento normalizado e validado", async () => {
    const { dono } = await empresa();
    const c = await criarCliente(dono, { nome: "Padaria Estrela", tipo: "PJ", documento: "11.222.333/0001-81", whatsapp: "31 99999-0000", origem: "WHATSAPP", imovel: { ...endereco, tipo: "COMERCIO" } });
    expect(c.documento).toBe("11222333000181");
    const ficha = await obterCliente(dono, c.id);
    expect(ficha.imoveis).toHaveLength(1);
    expect(ficha.imoveis[0].bairro).toBe("Savassi");
    await expect(criarCliente(dono, { nome: "X Y", tipo: "PF", documento: "123" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("documento repetido na mesma empresa é conflito; em outra empresa pode", async () => {
    const a = await empresa("aa");
    const b = await empresa("bb");
    await criarCliente(a.dono, { nome: "João Silva", tipo: "PF", documento: "529.982.247-25" });
    await expect(criarCliente(a.dono, { nome: "João 2", tipo: "PF", documento: "52998224725" })).rejects.toMatchObject({ codigo: "CONFLITO" });
    await expect(criarCliente(b.dono, { nome: "João Silva", tipo: "PF", documento: "52998224725" })).resolves.toBeTruthy();
  });

  it("busca por nome, telefone e bairro, só da própria empresa", async () => {
    const a = await empresa("aa");
    const b = await empresa("bb");
    await criarCliente(a.dono, { nome: "Maria Souza", tipo: "PF", telefone: "31 3333-1111", imovel: { ...endereco, bairro: "Buritis" } });
    await criarCliente(a.dono, { nome: "José Lima", tipo: "PF" });
    await criarCliente(b.dono, { nome: "Maria de Outra", tipo: "PF" });
    expect((await buscarClientes(a.dono, { q: "maria" })).itens.map((c) => c.nome)).toEqual(["Maria Souza"]);
    expect((await buscarClientes(a.dono, { q: "3333" })).itens).toHaveLength(1);
    expect((await buscarClientes(a.dono, { q: "buritis" })).itens).toHaveLength(1);
    expect((await buscarClientes(a.dono, {})).total).toBe(2);
  });

  it("não lê nem altera cliente ou imóvel de outra empresa", async () => {
    const a = await empresa("aa");
    const b = await empresa("bb");
    const c = await criarCliente(b.dono, { nome: "De B", tipo: "PF", imovel: endereco });
    const ficha = await obterCliente(b.dono, c.id);
    await expect(obterCliente(a.dono, c.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(atualizarCliente(a.dono, c.id, { nome: "Hack" })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(criarImovel(a.dono, c.id, endereco)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(atualizarImovel(a.dono, ficha.imoveis[0].id, { bairro: "X" })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });

  it("ficha do imóvel guarda dados elétricos", async () => {
    const { dono } = await empresa();
    const c = await criarCliente(dono, { nome: "Condomínio Ipê", tipo: "PJ" });
    const i = await criarImovel(dono, c.id, { ...endereco, tipo: "CONDOMINIO", tipoLigacao: "TRIFASICA", cargaInstaladaKw: 80, temSpda: true });
    await atualizarImovel(dono, i.id, { temSolar: true, potenciaSolarKwp: 12.5 });
    const f = await obterCliente(dono, c.id);
    expect(f.imoveis[0]).toMatchObject({ tipoLigacao: "TRIFASICA", cargaInstaladaKw: 80, temSpda: true, temSolar: true, potenciaSolarKwp: 12.5 });
  });

  it("técnico não cadastra cliente; vendedor e atendente cadastram", async () => {
    const e = await empresa();
    await expect(criarCliente(e.como("TECNICO"), { nome: "Fulano", tipo: "PF" })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(criarCliente(e.como("ATENDENTE"), { nome: "Fulano", tipo: "PF" })).resolves.toBeTruthy();
    await expect(criarCliente(e.como("VENDEDOR_EXTERNO"), { nome: "Beltrano", tipo: "PF" })).resolves.toBeTruthy();
  });
});

describe("catálogo", () => {
  beforeEach(limparBanco);

  it("cria serviço ligado a linha e produto; lista por tipo", async () => {
    const { dono } = await empresa();
    const [linha] = await listarLinhas(dono);
    const s = await criarItem(dono, { tipo: "SERVICO", nome: "Trocar disjuntor", linhaId: linha.id, precoCentavos: 18000, tempoPadraoMin: 40, garantiaDias: 90 });
    await criarItem(dono, { tipo: "PRODUTO", nome: "Disjuntor 40 A", codigo: "DJ40", precoCentavos: 6500, custoCentavos: 3200, unidade: "un" });
    expect((await listarItens(dono, { tipo: "SERVICO" })).map((i) => i.nome)).toEqual(["Trocar disjuntor"]);
    expect((await listarItens(dono, { tipo: "PRODUTO" }))[0].custoCentavos).toBe(3200);
    expect(s.linhaId).toBe(linha.id);
  });

  it("composição de materiais do serviço; recusa material que não é produto ou de outra empresa", async () => {
    const a = await empresa("aa");
    const b = await empresa("bb");
    const s = await criarItem(a.dono, { tipo: "SERVICO", nome: "Instalar chuveiro", precoCentavos: 15000 });
    const p = await criarItem(a.dono, { tipo: "PRODUTO", nome: "Fio 6mm", unidade: "m", precoCentavos: 900 });
    const deB = await criarItem(b.dono, { tipo: "PRODUTO", nome: "Fio B", precoCentavos: 100 });
    await definirComposicao(a.dono, s.id, [{ materialId: p.id, quantidade: 5 }]);
    expect((await obterItem(a.dono, s.id)).materiais.map((m) => [m.material.nome, m.quantidade])).toEqual([["Fio 6mm", 5]]);
    await expect(definirComposicao(a.dono, s.id, [{ materialId: deB.id, quantidade: 1 }])).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(definirComposicao(a.dono, s.id, [{ materialId: s.id, quantidade: 1 }])).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("valida preço e linha; código único por empresa; só dono altera", async () => {
    const e = await empresa();
    const b = await empresa("bb");
    const [linhaB] = await listarLinhas(b.dono);
    await expect(criarItem(e.dono, { tipo: "SERVICO", nome: "X serviço", precoCentavos: -1 })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(criarItem(e.dono, { tipo: "SERVICO", nome: "X serviço", precoCentavos: 1, linhaId: linhaB.id })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await criarItem(e.dono, { tipo: "PRODUTO", nome: "A item", codigo: "C1", precoCentavos: 1 });
    await expect(criarItem(e.dono, { tipo: "PRODUTO", nome: "B item", codigo: "C1", precoCentavos: 1 })).rejects.toMatchObject({ codigo: "CONFLITO" });
    const i = await criarItem(e.dono, { tipo: "PRODUTO", nome: "C item", precoCentavos: 1 });
    await expect(atualizarItem(e.como("VENDEDOR_INTERNO"), i.id, { precoCentavos: 2 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await atualizarItem(e.dono, i.id, { ativo: false });
    expect(await listarItens(e.dono, { tipo: "PRODUTO", soAtivos: true })).toHaveLength(1);
  });
});

describe("ajustes da revisão da fase 2", () => {
  beforeEach(limparBanco);

  it("telefone gravado só com dígitos e achado pela busca formatada", async () => {
    const { dono } = await empresa();
    const c = await criarCliente(dono, { nome: "Fone Teste", tipo: "PF", whatsapp: "(31) 99999-0000" });
    expect(c.whatsapp).toBe("31999990000");
    expect((await buscarClientes(dono, { q: "(31) 99999" })).itens).toHaveLength(1);
    await expect(criarCliente(dono, { nome: "Fone Ruim", tipo: "PF", telefone: "123" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(criarCliente(dono, { nome: "Doc Ruim", tipo: "PF", documento: "abc" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("kit com material repetido dá erro claro; técnico não lê clientes nem catálogo", async () => {
    const e = await empresa();
    const s = await criarItem(e.dono, { tipo: "SERVICO", nome: "Serv X", precoCentavos: 100 });
    const p = await criarItem(e.dono, { tipo: "PRODUTO", nome: "Prod X", precoCentavos: 100 });
    await expect(definirComposicao(e.dono, s.id, [{ materialId: p.id, quantidade: 1 }, { materialId: p.id, quantidade: 2 }])).rejects.toThrow(/mais de uma vez/);
    await expect(buscarClientes(e.como("TECNICO"), {})).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(listarItens(e.como("TECNICO"), {})).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(criarItem(e.dono, { tipo: "PRODUTO", nome: "Caro demais", precoCentavos: 3_000_000_000 })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});
