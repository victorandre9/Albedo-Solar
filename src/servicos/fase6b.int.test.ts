import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import {
  cadastrarFerramenta, retirarFerramenta, devolverFerramenta, registrarCalibracao, porCodigo, instrumentoValido, minhasFerramentas, alertasFerramentas,
} from "./ferramentas";
import { cadastrarBem, transferirBem, solicitarBaixa, decidirBaixa, obterBem } from "./patrimonio";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-03T10:00:00Z");
const dia = (n: number) => new Date(t0.getTime() + n * 86_400_000);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa T", slug: "tt", dono: { nome: "Dono", email: "dono@tt.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@tt.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  return { dono, marcos: await mk("Marcos", ["TECNICO"]), diego: await mk("Diego", ["TECNICO"]), eng: await mk("Eng", ["ENGENHEIRO"]), fin: await mk("Fin", ["FINANCEIRO"]) };
}

describe("ferramentas e instrumentos", () => {
  beforeEach(limparBanco);

  it("cadastro gera código curto único; achado pelo QR", async () => {
    const c = await cenario();
    const f = await cadastrarFerramenta(c.eng, { nome: "Escada 7 degraus", tipo: "FERRAMENTA" });
    expect(f.codigo).toMatch(/^[A-Z0-9]{6}$/);
    expect((await porCodigo(c.marcos, f.codigo.toLowerCase()))?.tipo).toBe("FERRAMENTA");
    await expect(cadastrarFerramenta(c.marcos, { nome: "X ferr", tipo: "FERRAMENTA" })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("retirada e devolução; avaria vira ocorrência com responsável", async () => {
    const c = await cenario();
    const f = await cadastrarFerramenta(c.eng, { nome: "Alicate amperímetro", tipo: "INSTRUMENTO" });
    await retirarFerramenta(c.marcos, f.id, {}, t0);
    await expect(retirarFerramenta(c.diego, f.id, {}, t0)).rejects.toThrow(/com Marcos/);
    expect((await minhasFerramentas(c.marcos)).map((x) => x.id)).toEqual([f.id]);
    await expect(devolverFerramenta(c.diego, f.id, { estado: "BOM" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(devolverFerramenta(c.marcos, f.id, { estado: "AVARIADO" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await devolverFerramenta(c.marcos, f.id, { estado: "AVARIADO", ocorrencia: "Display quebrou na queda" }, dia(1));
    const fe = await prisma.ferramenta.findUniqueOrThrow({ where: { id: f.id } });
    expect(fe).toMatchObject({ estado: "AVARIADO", responsavelId: null });
    const ca = await prisma.cautelaFerramenta.findFirstOrThrow({ where: { ferramentaId: f.id } });
    expect(ca).toMatchObject({ tecnicoId: c.marcos.usuarioId, ocorrencia: "Display quebrou na queda" });
    await expect(retirarFerramenta(c.diego, f.id, {}, t0)).rejects.toThrow(/avariad/i);
  });

  it("devolução em dobro não sobrescreve; financeiro não devolve por ninguém", async () => {
    const c = await cenario();
    const f = await cadastrarFerramenta(c.eng, { nome: "Furadeira", tipo: "FERRAMENTA" });
    await retirarFerramenta(c.marcos, f.id, {}, t0);
    await expect(devolverFerramenta(c.fin, f.id, { estado: "BOM" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await Promise.allSettled([
      devolverFerramenta(c.marcos, f.id, { estado: "BOM" }, dia(1)),
      devolverFerramenta(c.marcos, f.id, { estado: "PERDIDO", ocorrencia: "sumiu" }, dia(1)),
    ]);
    expect(await prisma.cautelaFerramenta.count({ where: { ferramentaId: f.id, devolvidaEm: { not: null } } })).toBe(1);
    await retirarFerramenta(c.diego, f.id, {}, dia(2)).catch(() => undefined);
    const fe = await prisma.ferramenta.findUniqueOrThrow({ where: { id: f.id } });
    // quem devolveu por último manda no estado, mas nunca apaga a retirada de outro
    if (fe.estado === "BOM") expect(fe.responsavelId).toBe(c.diego.usuarioId);
    await expect(devolverFerramenta(c.marcos, f.id, { estado: "AVARIADO", ocorrencia: "tarde" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("calibração: instrumento vencido não vale para laudo; alerta de vencimento", async () => {
    const c = await cenario();
    const i = await cadastrarFerramenta(c.eng, { nome: "Terrômetro", tipo: "INSTRUMENTO", calibravel: true });
    expect(await instrumentoValido(c.eng, i.id, t0)).toBe(false);
    await registrarCalibracao(c.eng, i.id, { em: t0, validaAte: dia(20), certificado: "CERT-1" });
    expect(await instrumentoValido(c.eng, i.id, dia(10))).toBe(true);
    expect(await instrumentoValido(c.eng, i.id, dia(30))).toBe(false);
    const a = await alertasFerramentas(c.eng, dia(5));
    expect(a.calibracaoVencendo.map((x) => x.id)).toEqual([i.id]);
    await expect(registrarCalibracao(c.eng, i.id, { em: t0, validaAte: dia(-1) })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});

describe("patrimônio", () => {
  beforeEach(limparBanco);

  it("cadastra, transfere com histórico e baixa só com aprovação do dono", async () => {
    const c = await cenario();
    const b = await cadastrarBem(c.fin, { nome: "Notebook do escritório", categoria: "Informática", local: "Escritório", valorAquisicaoCentavos: 450000 });
    await transferirBem(c.fin, b.id, { responsavelId: c.eng.usuarioId, local: "Obra Sion", detalhe: "Uso na obra" });
    await solicitarBaixa(c.fin, b.id, { motivo: "PERDA", detalhe: "Roubado no carro" });
    await expect(decidirBaixa(c.fin, b.id, true)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await decidirBaixa(c.dono, b.id, true);
    const f = await obterBem(c.dono, b.id);
    expect(f.situacao).toBe("BAIXADO");
    expect(f.eventos.map((e) => e.tipo)).toEqual(["CADASTRO", "TRANSFERENCIA", "BAIXA_SOLICITADA", "BAIXA_APROVADA"]);
    await expect(transferirBem(c.fin, b.id, { local: "X" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});
