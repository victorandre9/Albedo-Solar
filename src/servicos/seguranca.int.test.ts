import { beforeEach, describe, expect, it } from "vitest";
import { prisma, dbDaEmpresa } from "@/lib/db";
import { limparBanco, criarEmpresa } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { carregarContexto } from "./autenticacao";
import { atualizarUsuario, criarUsuario } from "./usuarios";
import { registrarTentativa, limparTentativas, LIMITES_LOGIN } from "@/lib/auth/limite";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";

async function base() {
  const r = await provisionarEmpresa({ nome: "Empresa Seg", slug: "seg", dono: { nome: "Dono", email: "dono@seg.exemplo", senha: SENHA } });
  const ctx: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  return { ...r, ctx };
}

describe("carregarContexto: sessão revalidada no banco", () => {
  beforeEach(limparBanco);

  it("devolve perfis atuais do banco, não os do token", async () => {
    const { ctx } = await base();
    const u = await criarUsuario(ctx, { nome: "Téc", email: "t@seg.exemplo", senha: SENHA, perfis: ["TECNICO"] });
    await atualizarUsuario(ctx, u.id, { perfis: ["ATENDENTE"] });
    expect((await carregarContexto(u.id))?.perfis).toEqual(["ATENDENTE"]);
  });

  it("usuário desativado ou empresa inativa perde o acesso na hora", async () => {
    const { ctx, empresa } = await base();
    const u = await criarUsuario(ctx, { nome: "Téc", email: "t@seg.exemplo", senha: SENHA, perfis: ["TECNICO"] });
    await atualizarUsuario(ctx, u.id, { ativo: false });
    expect(await carregarContexto(u.id)).toBeNull();
    await prisma.empresa.update({ where: { id: empresa.id }, data: { ativa: false } });
    expect(await carregarContexto(ctx.usuarioId)).toBeNull();
    expect(await carregarContexto("nao-existe")).toBeNull();
  });
});

describe("limite de login no banco", () => {
  beforeEach(limparBanco);

  it("bloqueia e-mail+IP depois do máximo, sem travar o mesmo e-mail em outro IP", async () => {
    for (let i = 0; i < LIMITES_LOGIN.porEmailIp; i++) expect(await registrarTentativa("a@x.exemplo", "1.1.1.1")).toBe(true);
    expect(await registrarTentativa("a@x.exemplo", "1.1.1.1")).toBe(false);
    expect(await registrarTentativa("a@x.exemplo", "2.2.2.2")).toBe(true);
  });

  it("bloqueia IP que tenta muitos e-mails", async () => {
    for (let i = 0; i < LIMITES_LOGIN.porIp; i++) await registrarTentativa(`u${i}@x.exemplo`, "9.9.9.9");
    expect(await registrarTentativa("outro@x.exemplo", "9.9.9.9")).toBe(false);
  });

  it("logins certos (trocar de usuário na demonstração) não travam o IP", async () => {
    for (let i = 0; i < LIMITES_LOGIN.porIp + 10; i++) {
      expect(await registrarTentativa(`u${i % 8}@x.exemplo`, "8.8.8.8")).toBe(true);
      await limparTentativas(`u${i % 8}@x.exemplo`, "8.8.8.8");
    }
  });
});

describe("escopo endurecido", () => {
  beforeEach(limparBanco);

  it("update não move registro para outra empresa", async () => {
    const a = await criarEmpresa("A");
    const b = await criarEmpresa("B");
    const p = await prisma.prazo.create({ data: { empresaId: a.id, chave: "k", rotulo: "K", valor: 1, unidade: "DIAS" } });
    await dbDaEmpresa(a.id).prazo.update({ where: { id: p.id }, data: { empresaId: b.id, valor: 2 } });
    await dbDaEmpresa(a.id).prazo.updateMany({ data: { empresaId: b.id } });
    expect((await prisma.prazo.findUniqueOrThrow({ where: { id: p.id } })).empresaId).toBe(a.id);
  });

  it("empresa no cliente com escopo só enxerga a própria", async () => {
    const a = await criarEmpresa("A");
    await criarEmpresa("B");
    expect((await dbDaEmpresa(a.id).empresa.findMany()).map((e) => e.id)).toEqual([a.id]);
  });
});

describe("e-mail repetido não revela outra empresa", () => {
  beforeEach(limparBanco);

  it("mensagem de conflito é genérica", async () => {
    const { ctx } = await base();
    const outra = await provisionarEmpresa({ nome: "Outra", slug: "outra", dono: { nome: "Dono O", email: "d@outra.exemplo", senha: SENHA } });
    await expect(
      criarUsuario(ctx, { nome: "Xx", email: "d@outra.exemplo", senha: SENHA, perfis: ["TECNICO"] }),
    ).rejects.toThrow(/não foi possível usar este e-mail/i);
    expect(outra.empresa.id).toBeTruthy();
  });
});
