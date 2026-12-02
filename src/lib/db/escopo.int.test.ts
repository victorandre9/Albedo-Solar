import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { dbDaEmpresa } from "./escopo";
import { criarEmpresa, limparBanco } from "@/test/banco";

describe("dbDaEmpresa: isolamento por empresa", () => {
  beforeEach(limparBanco);

  async function cenario() {
    const a = await criarEmpresa("A");
    const b = await criarEmpresa("B");
    await prisma.prazo.createMany({
      data: [
        { empresaId: a.id, chave: "x", rotulo: "X de A", valor: 1, unidade: "DIAS" },
        { empresaId: b.id, chave: "x", rotulo: "X de B", valor: 2, unidade: "DIAS" },
      ],
    });
    return { a, b };
  }

  it("findMany só devolve dados da própria empresa", async () => {
    const { a } = await cenario();
    const prazos = await dbDaEmpresa(a.id).prazo.findMany();
    expect(prazos.map((p) => p.rotulo)).toEqual(["X de A"]);
  });

  it("count e findFirst respeitam a empresa mesmo com filtro de outra", async () => {
    const { a, b } = await cenario();
    const db = dbDaEmpresa(a.id);
    expect(await db.prazo.count()).toBe(1);
    expect(await db.prazo.findFirst({ where: { empresaId: b.id } })).toBeNull();
  });

  it("create grava com a empresa do escopo, ignorando a informada", async () => {
    const { a, b } = await cenario();
    const novo = await dbDaEmpresa(a.id).prazo.create({
      data: { empresaId: b.id, chave: "y", rotulo: "Y", valor: 3, unidade: "DIAS" },
    });
    expect(novo.empresaId).toBe(a.id);
  });

  it("updateMany e deleteMany não alcançam outra empresa", async () => {
    const { a, b } = await cenario();
    const db = dbDaEmpresa(a.id);
    await db.prazo.updateMany({ data: { valor: 99 } });
    await db.prazo.deleteMany({});
    const deB = await prisma.prazo.findFirst({ where: { empresaId: b.id } });
    expect(deB?.valor).toBe(2);
    expect(await prisma.prazo.count({ where: { empresaId: a.id } })).toBe(0);
  });

  it("update por id de outra empresa falha", async () => {
    const { a, b } = await cenario();
    const deB = await prisma.prazo.findFirstOrThrow({ where: { empresaId: b.id } });
    await expect(dbDaEmpresa(a.id).prazo.update({ where: { id: deB.id }, data: { valor: 0 } })).rejects.toThrow();
  });

  it("findUnique por id de outra empresa devolve nulo", async () => {
    const { a, b } = await cenario();
    const deB = await prisma.prazo.findFirstOrThrow({ where: { empresaId: b.id } });
    expect(await dbDaEmpresa(a.id).prazo.findUnique({ where: { id: deB.id } })).toBeNull();
  });

  it("recusa empresaId vazio", () => {
    expect(() => dbDaEmpresa("")).toThrow(/empresa/i);
  });
});
