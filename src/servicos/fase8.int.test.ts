import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { cadastrarFerramenta, registrarCalibracao } from "./ferramentas";
import { criarLaudo, salvarInspecao, emitirLaudo, carteiraVencimentos, gerarRenovacao, obterLaudo } from "./laudos";
import { registrarArt, baixarArt, listarArts } from "./arts";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-01T12:00:00Z");
const dia = (n: number) => new Date(t0.getTime() + n * 86_400_000);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa L", slug: "ll", dono: { nome: "Dono", email: "dono@ll.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@ll.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const eng = await mk("Eng", ["ENGENHEIRO"]);
  const tec = await mk("Tec", ["TECNICO"]);
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Condomínio Laudo", tipo: "PJ" } });
  const terr = await cadastrarFerramenta(eng, { nome: "Terrômetro", tipo: "INSTRUMENTO", calibravel: true });
  return { dono, eng, tec, cliente, terr };
}

describe("laudos", () => {
  beforeEach(limparBanco);

  it("inspeção com checklist e medição; instrumento sem calibração bloqueia emissão; validade pelo prazo", async () => {
    const c = await cenario();
    const l = await criarLaudo(c.eng, { clienteId: c.cliente.id, tipo: "SPDA", dataInspecao: t0, valorCentavos: 220000 });
    expect(l.numero).toBe(1);
    await expect(criarLaudo(c.tec, { clienteId: c.cliente.id, tipo: "SPDA", dataInspecao: t0 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const det = await obterLaudo(c.eng, l.id);
    expect(det.modelo.length).toBeGreaterThan(3);
    await salvarInspecao(c.eng, l.id, {
      checklist: det.modelo.map((m) => ({ itemId: m.id, resultado: "OK" as const })),
      medicoes: [{ descricao: "Resistência de aterramento", valor: "8,2", unidade: "Ω", instrumentoId: c.terr.id }],
      conclusao: "CONFORME", parecer: "Sistema em conformidade.",
    });
    await expect(emitirLaudo(c.eng, l.id, dia(1))).rejects.toThrow(/calibra/i);
    await registrarCalibracao(c.eng, c.terr.id, { em: dia(-10), validaAte: dia(355) });
    await emitirLaudo(c.eng, l.id, dia(1));
    const e = await obterLaudo(c.eng, l.id);
    expect(e.status).toBe("EMITIDO");
    expect(e.validoAte?.getUTCFullYear()).toBe(2027); // 12 meses (prazo configurável)
    await expect(salvarInspecao(c.eng, l.id, { checklist: [], medicoes: [] })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("não emite sem conclusão; não conforme exige recomendações", async () => {
    const c = await cenario();
    const l = await criarLaudo(c.eng, { clienteId: c.cliente.id, tipo: "TERMOGRAFIA", dataInspecao: t0 });
    await expect(emitirLaudo(c.eng, l.id, t0)).rejects.toMatchObject({ codigo: "INVALIDO" });
    await salvarInspecao(c.eng, l.id, { checklist: [], medicoes: [], conclusao: "NAO_CONFORME", parecer: "Ponto quente no QDG" });
    await expect(emitirLaudo(c.eng, l.id, t0)).rejects.toThrow(/recomenda/i);
  });

  it("carteira 30/60/90 e proposta de renovação uma vez só", async () => {
    const c = await cenario();
    await registrarCalibracao(c.eng, c.terr.id, { em: dia(-400), validaAte: dia(400) });
    const mk = async (diasAtras: number) => {
      const l = await criarLaudo(c.eng, { clienteId: c.cliente.id, tipo: "SPDA", dataInspecao: dia(-diasAtras), valorCentavos: 200000 });
      await salvarInspecao(c.eng, l.id, { checklist: [], medicoes: [], conclusao: "CONFORME", parecer: "Ok" });
      await emitirLaudo(c.eng, l.id, dia(-diasAtras));
      return l;
    };
    const a = await mk(345); // vence em ~20 dias
    await mk(310); // ~55 dias
    await mk(200); // fora da janela
    const cart = await carteiraVencimentos(c.eng, t0);
    expect(cart.ate30.map((x) => x.id)).toEqual([a.id]);
    expect(cart.ate60).toHaveLength(1);
    expect(cart.ate90).toHaveLength(0);
    const orc = await gerarRenovacao(c.eng, a.id);
    expect(orc.status).toBe("RASCUNHO");
    const de2 = await gerarRenovacao(c.eng, a.id);
    expect(de2.id).toBe(orc.id);
    const b = await mk(340);
    const [x, y] = await Promise.all([gerarRenovacao(c.eng, b.id), gerarRenovacao(c.eng, b.id)]);
    expect(x.id).toBe(y.id);
    expect((await carteiraVencimentos(c.eng, t0)).ate30[0].propostaRenovacaoId).toBe(orc.id);
  });
});

describe("ART", () => {
  beforeEach(limparBanco);

  it("registra, lista pendentes de baixa e baixa", async () => {
    const c = await cenario();
    const art = await registrarArt(c.eng, { numero: "MG2026000123", tipo: "OBRA_SERVICO", descricao: "Laudo SPDA", clienteId: c.cliente.id, registradaEm: t0 });
    await expect(registrarArt(c.eng, { numero: "MG2026000123", tipo: "OBRA_SERVICO", descricao: "dup", registradaEm: t0 })).rejects.toMatchObject({ codigo: "CONFLITO" });
    await expect(registrarArt(c.tec, { numero: "X1", tipo: "OBRA_SERVICO", descricao: "x", registradaEm: t0 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    expect((await listarArts(c.eng, { status: "REGISTRADA" })).map((x) => x.id)).toEqual([art.id]);
    await baixarArt(c.eng, art.id, dia(30));
    await expect(baixarArt(c.eng, art.id, dia(31))).rejects.toMatchObject({ codigo: "INVALIDO" });
    expect(await listarArts(c.eng, { status: "REGISTRADA" })).toHaveLength(0);
  });

  it("vínculo com laudo: um laudo, uma ART, mesmo cliente", async () => {
    const c = await cenario();
    const outro = await prisma.cliente.create({ data: { empresaId: c.dono.empresaId, nome: "Outro", tipo: "PF" } });
    const l = await criarLaudo(c.eng, { clienteId: c.cliente.id, tipo: "SPDA", dataInspecao: t0 });
    await expect(registrarArt(c.eng, { numero: "A-1", tipo: "OBRA_SERVICO", descricao: "Laudo", clienteId: outro.id, laudoId: l.id, registradaEm: t0 })).rejects.toMatchObject({ codigo: "INVALIDO" });
    const a = await registrarArt(c.eng, { numero: "A-2", tipo: "OBRA_SERVICO", descricao: "Laudo", clienteId: c.cliente.id, laudoId: l.id, registradaEm: t0 });
    expect((await prisma.laudo.findUniqueOrThrow({ where: { id: l.id } })).artId).toBe(a.id);
    await expect(registrarArt(c.eng, { numero: "A-3", tipo: "OBRA_SERVICO", descricao: "Laudo", laudoId: l.id, registradaEm: t0 })).rejects.toMatchObject({ codigo: "INVALIDO" });
    expect(await prisma.art.count()).toBe(1);
  });
});
