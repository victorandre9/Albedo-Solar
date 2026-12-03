import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { agendarVisita } from "./visitas";
import { copiarMetasDoMesAnterior, definirMetas, desempenhoVendedor, painelComercial } from "./desempenho";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00"); // terça; 11 de 23 dias úteis decorridos

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa D", slug: "dd", dono: { nome: "Dono", email: "dono@dd.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@dd.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const gc = await mk("Gestor", ["GESTOR_COMERCIAL"]);
  const interno = await mk("Ana", ["VENDEDOR_INTERNO"]);
  const externo = await mk("Carlos", ["VENDEDOR_EXTERNO"]);
  const outroExterno = await mk("Pedro", ["VENDEDOR_EXTERNO"]);
  await prisma.apoioVendedor.create({ data: { empresaId: r.empresa.id, internoId: interno.usuarioId, externoId: externo.usuarioId } });
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Loja Exemplo", tipo: "PJ", origem: "INDICACAO", donoId: externo.usuarioId } });
  return { dono, gc, interno, externo, outroExterno, cliente, empresaId: r.empresa.id };
}

async function venda(empresaId: string, vendedorId: string, clienteId: string, numero: number, valorCentavos: number, aprovadoEm: Date | null) {
  return prisma.orcamento.create({
    data: {
      empresaId, numero, clienteId, vendedorId, titulo: `Orçamento ${numero}`, tokenPublico: `tk-${numero}`,
      status: aprovadoEm ? "APROVADO" : "ENVIADO", enviadoEm: br("2026-12-02"), aprovadoEm,
      opcoes: { create: { empresaId, nivel: "RECOMENDADA", nome: "Opção", itens: { create: { empresaId, descricao: "Serviço", quantidade: 1, precoUnitCentavos: valorCentavos, custoUnitCentavos: 0 } } } },
    },
    include: { opcoes: true },
  }).then((o) => (aprovadoEm ? prisma.orcamento.update({ where: { id: o.id }, data: { opcaoAprovadaId: o.opcoes[0].id } }) : o));
}

describe("metas e desempenho comercial", () => {
  beforeEach(limparBanco);

  it("interno agenda visita só para o externo que apoia e a visita registra quem agendou", async () => {
    const c = await cenario();
    const amanha = new Date(Date.now() + 86_400_000);
    const v = await agendarVisita(c.interno, { clienteId: c.cliente.id, agendadaPara: amanha, objetivo: "Visita técnica", paraVendedorId: c.externo.usuarioId });
    expect(v.vendedorId).toBe(c.externo.usuarioId);
    expect(v.agendadaPorId).toBe(c.interno.usuarioId);
    await expect(agendarVisita(c.interno, { clienteId: c.cliente.id, agendadaPara: amanha, objetivo: "Visita técnica", paraVendedorId: c.outroExterno.usuarioId })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("calcula meta × realizado, ritmo e situação do externo e do interno", async () => {
    const c = await cenario();
    await expect(definirMetas(c.externo, "2026-12", c.externo.usuarioId, { VISITAS: 10 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await definirMetas(c.gc, "2026-12", c.externo.usuarioId, { FATURAMENTO: 1_000_000, VISITAS: 20, PROPOSTAS: 10, CONTRATOS: 4 });
    await definirMetas(c.gc, "2026-12", c.interno.usuarioId, { AGENDAMENTOS: 10 });
    await venda(c.empresaId, c.externo.usuarioId, c.cliente.id, 1, 600_000, br("2026-12-05"));
    await venda(c.empresaId, c.externo.usuarioId, c.cliente.id, 2, 300_000, null);
    for (let i = 0; i < 4; i++) {
      await prisma.visita.create({ data: { empresaId: c.empresaId, vendedorId: c.externo.usuarioId, clienteId: c.cliente.id, agendadaPara: br("2026-12-03"), objetivo: "x", status: "FEITA", checkoutEm: br("2026-12-03", "11:00"), agendadaPorId: c.interno.usuarioId, criadaEm: br("2026-12-01") } });
    }
    await prisma.visita.create({ data: { empresaId: c.empresaId, vendedorId: c.externo.usuarioId, clienteId: c.cliente.id, agendadaPara: br("2026-12-04"), objetivo: "x", status: "AGENDADA", agendadaPorId: c.interno.usuarioId, criadaEm: br("2026-12-01") } });

    const ext = await desempenhoVendedor(c.externo, "2026-12", undefined, AGORA);
    const card = (i: string) => ext.cartoes.find((x) => x.indicador === i)!.progresso;
    expect(card("FATURAMENTO")).toMatchObject({ meta: 1_000_000, realizado: 600_000, situacao: "ACIMA" });
    expect(card("VISITAS")).toMatchObject({ meta: 20, realizado: 4, situacao: "ABAIXO" });
    expect(card("PROPOSTAS").realizado).toBe(2);
    expect(card("CONTRATOS").realizado).toBe(1);
    expect(ext.taxaFechamento).toBe(0.5);

    const int = await desempenhoVendedor(c.interno, "2026-12", undefined, AGORA);
    expect(int.cartoes[0]).toMatchObject({ indicador: "AGENDAMENTOS", progresso: { meta: 10, realizado: 5 } });
    expect(int.comparecimento).toBe(0.8); // 4 feitas de 5 que já passaram

    await expect(desempenhoVendedor(c.interno, "2026-12", c.externo.usuarioId, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    expect((await desempenhoVendedor(c.gc, "2026-12", c.externo.usuarioId, AGORA)).nome).toBe("Carlos");
  });

  it("painel do gestor soma as metas da equipe e monta o funil; copia metas do mês anterior", async () => {
    const c = await cenario();
    await definirMetas(c.gc, "2026-11", c.externo.usuarioId, { FATURAMENTO: 500_000, VISITAS: 15 });
    await definirMetas(c.gc, "2026-11", c.outroExterno.usuarioId, { FATURAMENTO: 300_000 });
    expect(await copiarMetasDoMesAnterior(c.gc, "2026-12")).toBe(3);
    expect(await copiarMetasDoMesAnterior(c.gc, "2026-12")).toBe(0);
    await venda(c.empresaId, c.outroExterno.usuarioId, c.cliente.id, 1, 100_000, br("2026-12-10"));
    await expect(painelComercial(c.externo, "2026-12", AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const p = await painelComercial(c.gc, "2026-12", AGORA);
    expect(p.empresa.find((x) => x.indicador === "FATURAMENTO")!.progresso).toMatchObject({ meta: 800_000, realizado: 100_000 });
    expect(p.funil.map((e) => e.quantidade)).toEqual([0, 0, 1, 1]);
    expect(p.vendedores).toHaveLength(3);
  });

  it("isola por empresa", async () => {
    const c = await cenario();
    const r2 = await provisionarEmpresa({ nome: "Outra", slug: "ou", dono: { nome: "D2", email: "d2@ou.exemplo", senha: SENHA } });
    const d2: Contexto = { empresaId: r2.empresa.id, usuarioId: r2.dono.id, perfis: ["DONO"], nome: "D2" };
    await expect(definirMetas(d2, "2026-12", c.externo.usuarioId, { VISITAS: 5 })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(desempenhoVendedor(d2, "2026-12", c.externo.usuarioId, AGORA)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });
});
