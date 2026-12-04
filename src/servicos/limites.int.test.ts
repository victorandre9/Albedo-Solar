import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { atualizarPrazo, diasDoPrazo, listarPrazos } from "./configuracao";
import { painelComercial } from "./desempenho";
import { listarProjetos } from "./projetos";
import { decidaHoje } from "./indicadores";
import { visaoExecutiva } from "./diretoria";
import { painelTecnicos } from "./desempenho-operacao";
import type { Contexto } from "./contexto";

const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00");

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa L", slug: "ll", dono: { nome: "Dono", email: "dono@ll.exemplo", senha: "senha-de-teste-123" } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Cliente Exemplo", tipo: "PF", origem: "INDICACAO" } });
  return { dono, cliente, empresaId: r.empresa.id };
}

const idPrazo = async (empresaId: string, chave: string) => (await prisma.prazo.findFirstOrThrow({ where: { empresaId, chave } })).id;

describe("limites configuráveis por empresa", () => {
  beforeEach(limparBanco);

  it("usa o padrão do catálogo, o valor da empresa e volta ao padrão se a chave sumir", async () => {
    const c = await cenario();
    expect(await diasDoPrazo(c.empresaId, "proposta.parada")).toBe(7);
    await atualizarPrazo(c.dono, await idPrazo(c.empresaId, "proposta.parada"), 12);
    expect(await diasDoPrazo(c.empresaId, "proposta.parada")).toBe(12);
    await prisma.prazo.deleteMany({ where: { empresaId: c.empresaId, chave: "proposta.parada" } });
    expect(await diasDoPrazo(c.empresaId, "proposta.parada")).toBe(7);
  });

  it("empresa antiga sem as chaves novas passa a vê-las na tela de prazos", async () => {
    const c = await cenario();
    await prisma.prazo.deleteMany({ where: { empresaId: c.empresaId, chave: { in: ["projeto.parado", "alerta.vencimento"] } } });
    const chaves = (await listarPrazos(c.dono)).map((p) => p.chave);
    expect(chaves).toContain("projeto.parado");
    expect(chaves).toContain("alerta.vencimento");
  });

  it("proposta parada, obra parada e orçamento sem retorno seguem o prazo da empresa", async () => {
    const c = await cenario();
    await prisma.orcamento.create({
      data: { empresaId: c.empresaId, numero: 1, clienteId: c.cliente.id, vendedorId: c.dono.usuarioId, titulo: "Orçamento exemplo", tokenPublico: "tk-l1", status: "ENVIADO", enviadoEm: br("2026-12-10") },
    });
    // Enviado há 5 dias: não está parado com 7, está com 4.
    expect((await painelComercial(c.dono, "2026-12", AGORA)).saude.propostasParadas).toBe(0);
    await atualizarPrazo(c.dono, await idPrazo(c.empresaId, "proposta.parada"), 4);
    const p = await painelComercial(c.dono, "2026-12", AGORA);
    expect(p.saude.propostasParadas).toBe(1);
    expect(p.saude.diasPropostaParada).toBe(4);

    // Sem retorno: padrão 3 dias já pega; com 6 não pega.
    expect((await decidaHoje(c.dono, AGORA)).some((i) => i.texto.includes("sem resposta"))).toBe(true);
    await atualizarPrazo(c.dono, await idPrazo(c.empresaId, "orcamento.followup"), 6);
    expect((await decidaHoje(c.dono, AGORA)).some((i) => i.texto.includes("sem resposta"))).toBe(false);

    const linha = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: c.empresaId } });
    await prisma.projeto.create({
      data: { empresaId: c.empresaId, numero: 1, clienteId: c.cliente.id, linhaId: linha.id, titulo: "Obra exemplo", valorCentavos: 100_000,
        etapas: { create: { empresaId: c.empresaId, nome: "Execução", ordem: 1, iniciadaEm: br("2026-12-05") } } },
    });
    expect((await listarProjetos(c.dono, {}, AGORA))[0].parada).toBe(false); // 10 dias < 15
    await atualizarPrazo(c.dono, await idPrazo(c.empresaId, "projeto.parado"), 8);
    expect((await listarProjetos(c.dono, {}, AGORA))[0].parada).toBe(true);
  });

  it("margem boa e 1ª visita seguem a meta do placar; sem meta, 30% e 90%", async () => {
    const c = await cenario();
    expect((await visaoExecutiva(c.dono, "2026-12", AGORA)).serie.at(-1)!.metaMargem).toBe(0.3);
    expect((await painelTecnicos(c.dono, "2026-12", AGORA)).metaPrimeiraVisita).toBe(0.9);
    await prisma.metaEmpresa.createMany({ data: [
      { empresaId: c.empresaId, mes: "2026-12", indicador: "MARGEM", valor: 40 },
      { empresaId: c.empresaId, mes: "2026-12", indicador: "RETRABALHO", valor: 5 },
    ] });
    expect((await visaoExecutiva(c.dono, "2026-12", AGORA)).serie.at(-1)!.metaMargem).toBe(0.4);
    expect((await painelTecnicos(c.dono, "2026-12", AGORA)).metaPrimeiraVisita).toBeCloseTo(0.95);
  });
});
