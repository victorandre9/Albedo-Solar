import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { criarItem } from "./catalogo";
import { criarOS, iniciarOS, adicionarItemOS } from "./ordens";
import {
  cadastrarVeiculo, checklistSaida, devolverVeiculo, meuVeiculo, registrarAbastecimento, registrarManutencao,
  custosFrota, liberarVeiculo, itensChecklist, salvarItemChecklist,
} from "./frota";
import { almoxarifado, entradaEstoque, transferir, saldos, ajustarEstoque, aRepor, definirMinimo } from "./estoque";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-03T10:00:00Z");
const dia = (n: number) => new Date(t0.getTime() + n * 86_400_000);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa F", slug: "ff", dono: { nome: "Dono", email: "dono@ff.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@ff.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const marcos = await mk("Marcos", ["TECNICO"]);
  const diego = await mk("Diego", ["TECNICO"]);
  const atend = await mk("Atend", ["ATENDENTE"]);
  const fiorino = await cadastrarVeiculo(dono, { placa: "abc1d23", modelo: "Fiorino", kmAtual: 48000 });
  const strada = await cadastrarVeiculo(dono, { placa: "XYZ9Z99", modelo: "Strada", kmAtual: 30000 });
  const disj = await criarItem(dono, { tipo: "PRODUTO", nome: "Disjuntor 40 A", precoCentavos: 6500, custoCentavos: 3200 });
  const cabo = await criarItem(dono, { tipo: "PRODUTO", nome: "Cabo 6mm", unidade: "m", precoCentavos: 900, custoCentavos: 450 });
  return { dono, marcos, diego, atend, fiorino, strada, disj, cabo };
}

describe("frota", () => {
  beforeEach(limparBanco);

  it("placa normalizada e única; veículo ganha local de estoque", async () => {
    const c = await cenario();
    expect(c.fiorino.placa).toBe("ABC1D23");
    await expect(cadastrarVeiculo(c.dono, { placa: "ABC-1D23", modelo: "Outro", kmAtual: 1 })).rejects.toMatchObject({ codigo: "CONFLITO" });
    expect(await prisma.localEstoque.count({ where: { veiculoId: c.fiorino.id } })).toBe(1);
  });

  it("checklist com item crítico reprovado bloqueia a saída; aprovado libera e inicia o uso", async () => {
    const c = await cenario();
    const itens = await itensChecklist(c.dono, "VEICULO_SAIDA");
    expect(itens.some((i) => i.critico)).toBe(true);
    const freio = itens.find((i) => i.critico)!;
    const resp = (falha?: string) => itens.map((i) => ({ itemId: i.id, ok: i.id !== falha }));
    const r1 = await checklistSaida(c.marcos, c.fiorino.id, { km: 48100, respostas: resp(freio.id) }, t0);
    expect(r1).toMatchObject({ aprovado: false });
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id: c.fiorino.id } })).bloqueado).toBe(true);
    expect(await meuVeiculo(c.marcos)).toBeNull();
    const r2 = await checklistSaida(c.marcos, c.fiorino.id, { km: 48100, respostas: resp() }, t0);
    expect(r2.aprovado).toBe(true);
    expect((await meuVeiculo(c.marcos))?.veiculo.id).toBe(c.fiorino.id);
    await expect(checklistSaida(c.diego, c.fiorino.id, { km: 48100, respostas: resp() }, t0)).rejects.toThrow(/em uso/i);
    await expect(checklistSaida(c.marcos, c.fiorino.id, { km: 47000, respostas: resp() }, t0)).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("checklist precisa responder todos os itens; gestor libera bloqueio", async () => {
    const c = await cenario();
    const itens = await itensChecklist(c.dono, "VEICULO_SAIDA");
    await expect(checklistSaida(c.marcos, c.fiorino.id, { km: 48100, respostas: [{ itemId: itens[0].id, ok: true }] })).rejects.toThrow(/todos os itens/i);
    await prisma.veiculo.update({ where: { id: c.fiorino.id }, data: { bloqueado: true, motivoBloqueio: "Freio" } });
    await expect(liberarVeiculo(c.marcos, c.fiorino.id, "ok")).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await liberarVeiculo(c.dono, c.fiorino.id, "Freio trocado na oficina");
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id: c.fiorino.id } })).bloqueado).toBe(false);
  });

  it("devolução atualiza km; abastecimento e manutenção dão custo por km comparado à frota", async () => {
    const c = await cenario();
    const ok = async (ctx: Contexto, v: string, km: number) => {
      const itens = await itensChecklist(c.dono, "VEICULO_SAIDA");
      await checklistSaida(ctx, v, { km, respostas: itens.map((i) => ({ itemId: i.id, ok: true })) }, t0);
    };
    await ok(c.marcos, c.fiorino.id, 48000);
    await registrarAbastecimento(c.marcos, { veiculoId: c.fiorino.id, km: 48100, litros: 30, valorCentavos: 18000 }, dia(0));
    await devolverVeiculo(c.marcos, { km: 48200 }, dia(0));
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id: c.fiorino.id } })).kmAtual).toBe(48200);
    await registrarManutencao(c.dono, { veiculoId: c.fiorino.id, tipo: "CORRETIVA", descricao: "Embreagem", valorCentavos: 10000, em: dia(1) });
    await ok(c.diego, c.strada.id, 30000);
    await registrarAbastecimento(c.diego, { veiculoId: c.strada.id, km: 30150, litros: 10, valorCentavos: 6000 }, dia(0));
    await devolverVeiculo(c.diego, { km: 30400 }, dia(0));
    const custo = await custosFrota(c.dono, dia(-1), dia(5));
    const f = custo.veiculos.find((v) => v.id === c.fiorino.id)!;
    expect(f).toMatchObject({ km: 200, custoCentavos: 28000, custoPorKmCentavos: 140 });
    expect(custo.mediaPorKmCentavos).toBe(Math.round((28000 + 6000) / 600));
    expect(f.acimaDaMedia).toBe(true);
    await expect(devolverVeiculo(c.marcos, { km: 1 })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("construtor de checklist: gestor cria item crítico", async () => {
    const c = await cenario();
    await salvarItemChecklist(c.dono, { tipo: "VEICULO_SAIDA", texto: "Escada presa no rack", critico: true });
    expect((await itensChecklist(c.dono, "VEICULO_SAIDA")).some((i) => i.texto === "Escada presa no rack")).toBe(true);
    await expect(salvarItemChecklist(c.marcos, { tipo: "VEICULO_SAIDA", texto: "x item", critico: false })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});

describe("estoque", () => {
  beforeEach(limparBanco);

  it("entrada no almoxarifado com nota só como referência; transferência para o veículo", async () => {
    const c = await cenario();
    const alm = await almoxarifado(c.dono);
    await entradaEstoque(c.dono, { itemId: c.disj.id, quantidade: 10, custoUnitCentavos: 3000, notaReferencia: "NF 123" });
    const vLocal = await prisma.localEstoque.findFirstOrThrow({ where: { veiculoId: c.fiorino.id } });
    await transferir(c.dono, { itemId: c.disj.id, origemId: alm.id, destinoId: vLocal.id, quantidade: 3 });
    const s = await saldos(c.dono, c.disj.id);
    expect(s.find((x) => x.localId === alm.id)?.quantidade).toBe(7);
    expect(s.find((x) => x.localId === vLocal.id)?.quantidade).toBe(3);
    await expect(transferir(c.dono, { itemId: c.disj.id, origemId: alm.id, destinoId: vLocal.id, quantidade: 100 })).rejects.toThrow(/saldo/i);
  });

  it("material usado na OS sai do veículo do técnico (ou do almoxarifado)", async () => {
    const c = await cenario();
    const vLocal = await prisma.localEstoque.findFirstOrThrow({ where: { veiculoId: c.fiorino.id } });
    const alm = await almoxarifado(c.dono);
    await entradaEstoque(c.dono, { itemId: c.cabo.id, quantidade: 50 });
    await transferir(c.dono, { itemId: c.cabo.id, origemId: alm.id, destinoId: vLocal.id, quantidade: 20 });
    const itens = await itensChecklist(c.dono, "VEICULO_SAIDA");
    await checklistSaida(c.marcos, c.fiorino.id, { km: 48000, respostas: itens.map((i) => ({ itemId: i.id, ok: true })) });
    const cli = await criarCliente(c.dono, { nome: "Cliente F", tipo: "PF" });
    const os = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Inst", clienteId: cli.id, tecnicoId: c.marcos.usuarioId });
    await iniciarOS(c.marcos, os.id);
    await adicionarItemOS(c.marcos, os.id, { itemCatalogoId: c.cabo.id, quantidade: 5 });
    const s = await saldos(c.dono, c.cabo.id);
    expect(s.find((x) => x.localId === vLocal.id)?.quantidade).toBe(15);
    const os2 = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Inst 2", clienteId: cli.id, tecnicoId: c.diego.usuarioId });
    await iniciarOS(c.diego, os2.id);
    await adicionarItemOS(c.diego, os2.id, { itemCatalogoId: c.cabo.id, quantidade: 2 });
    expect((await saldos(c.dono, c.cabo.id)).find((x) => x.localId === alm.id)?.quantidade).toBe(28);
  });

  it("kit mínimo do veículo mostra o que repor; ajuste exige justificativa", async () => {
    const c = await cenario();
    const vLocal = await prisma.localEstoque.findFirstOrThrow({ where: { veiculoId: c.fiorino.id } });
    await definirMinimo(c.dono, { localId: vLocal.id, itemId: c.disj.id, minimo: 4 });
    const falta = await aRepor(c.dono);
    expect(falta).toEqual([expect.objectContaining({ localId: vLocal.id, itemId: c.disj.id, faltam: 4 })]);
    await expect(ajustarEstoque(c.dono, { localId: vLocal.id, itemId: c.disj.id, quantidade: 2, motivo: "" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await ajustarEstoque(c.dono, { localId: vLocal.id, itemId: c.disj.id, quantidade: 2, motivo: "Contagem" });
    expect((await aRepor(c.dono))[0].faltam).toBe(2);
    await expect(entradaEstoque(c.marcos, { itemId: c.disj.id, quantidade: 1 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});
