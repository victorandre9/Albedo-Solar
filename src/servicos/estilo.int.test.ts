import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { lerTemaBase } from "@/lib/tema/validacao";
import { TEMA_GREENSOL } from "@/lib/tema/tema";
import { provisionarEmpresa } from "./empresa";
import { definirEstiloEmpresa } from "./configuracao";
import type { Contexto } from "./contexto";

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa E", slug: "ee", dono: { nome: "Dono", email: "dono@ee.exemplo", senha: "senha-de-teste-123" } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  return { dono, empresaId: r.empresa.id };
}

const temaGuardado = async (id: string) => (await prisma.empresa.findUniqueOrThrow({ where: { id } })).tema;

describe("visual padrão da empresa", () => {
  beforeEach(limparBanco);

  it("dono escolhe; guarda só o visual no tema, mantendo marca e cores", async () => {
    const c = await cenario();
    await prisma.empresa.update({ where: { id: c.empresaId }, data: { tema: TEMA_GREENSOL.base as object } });
    await definirEstiloEmpresa(c.dono, "classico");
    const t = lerTemaBase(await temaGuardado(c.empresaId));
    expect(t.estilo).toBe("classico");
    expect(t.cores).toEqual(TEMA_GREENSOL.base.cores);
    expect(t.marca).toEqual(TEMA_GREENSOL.base.marca);
  });

  it("empresa sem tema guardado parte do tema padrão", async () => {
    const c = await cenario();
    await definirEstiloEmpresa(c.dono, "moderno");
    expect(lerTemaBase(await temaGuardado(c.empresaId)).estilo).toBe("moderno");
  });

  it("só o dono muda; valor desconhecido é recusado", async () => {
    const c = await cenario();
    const outro: Contexto = { ...c.dono, perfis: ["FINANCEIRO"] };
    await expect(definirEstiloEmpresa(outro, "classico")).rejects.toThrow();
    await expect(definirEstiloEmpresa(c.dono, "neon" as "classico")).rejects.toThrow();
    expect(await temaGuardado(c.empresaId)).toBeNull();
  });
});
