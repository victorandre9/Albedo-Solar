import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { autenticar } from "./autenticacao";
import { criarUsuario, listarUsuarios, atualizarUsuario } from "./usuarios";
import { alternarLinha, atualizarPrazo, atualizarConfigEmpresa, listarLinhas, listarPrazos, salvarEtapas } from "./configuracao";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";

async function novaEmpresa(slug = "greensol") {
  const r = await provisionarEmpresa({
    nome: "GreenSol",
    slug,
    dono: { nome: "Dono", email: `dono@${slug}.exemplo`, senha: SENHA },
  });
  const ctx: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  return { ...r, ctx };
}

describe("provisionarEmpresa", () => {
  beforeEach(limparBanco);

  it("cria empresa com 8 linhas, etapas, prazos padrão e o dono", async () => {
    const { empresa } = await novaEmpresa();
    expect(await prisma.linhaServico.count({ where: { empresaId: empresa.id } })).toBe(8);
    expect(await prisma.etapaLinha.count({ where: { empresaId: empresa.id } })).toBeGreaterThan(8);
    expect(await prisma.prazo.count({ where: { empresaId: empresa.id } })).toBeGreaterThanOrEqual(8);
    const dono = await prisma.usuario.findFirstOrThrow({ where: { empresaId: empresa.id } });
    expect(dono.perfis).toEqual(["DONO"]);
    expect(dono.senhaHash).not.toContain(SENHA);
  });

  it("recusa slug repetido", async () => {
    await novaEmpresa("xx");
    await expect(novaEmpresa("xx")).rejects.toMatchObject({ codigo: "CONFLITO" });
  });
});

describe("autenticar", () => {
  beforeEach(limparBanco);

  it("aceita senha certa e devolve dados públicos", async () => {
    const { empresa } = await novaEmpresa();
    const u = await autenticar("DONO@greensol.exemplo ", SENHA);
    expect(u).toMatchObject({ empresaId: empresa.id, perfis: ["DONO"] });
    expect(u).not.toHaveProperty("senhaHash");
  });

  it("recusa senha errada, e-mail inexistente e usuário inativo", async () => {
    const { ctx, dono } = await novaEmpresa();
    expect(await autenticar("dono@greensol.exemplo", "errada")).toBeNull();
    expect(await autenticar("ninguem@x.exemplo", SENHA)).toBeNull();
    const outro = await criarUsuario(ctx, { nome: "Téc", email: "t@greensol.exemplo", senha: SENHA, perfis: ["TECNICO"] });
    await atualizarUsuario(ctx, outro.id, { ativo: false });
    expect(await autenticar("t@greensol.exemplo", SENHA)).toBeNull();
    expect(dono.id).toBeTruthy();
  });

  it("recusa empresa inativa", async () => {
    const { empresa } = await novaEmpresa();
    await prisma.empresa.update({ where: { id: empresa.id }, data: { ativa: false } });
    expect(await autenticar("dono@greensol.exemplo", SENHA)).toBeNull();
  });
});

describe("usuários", () => {
  beforeEach(limparBanco);

  it("dono cria usuário com perfis; e-mail normalizado e único", async () => {
    const { ctx } = await novaEmpresa();
    const u = await criarUsuario(ctx, { nome: "Ana", email: " Ana@GreenSol.exemplo", senha: SENHA, perfis: ["VENDEDOR_INTERNO"] });
    expect(u.email).toBe("ana@greensol.exemplo");
    await expect(
      criarUsuario(ctx, { nome: "Ana 2", email: "ana@greensol.exemplo", senha: SENHA, perfis: ["TECNICO"] }),
    ).rejects.toMatchObject({ codigo: "CONFLITO" });
  });

  it("valida entrada: senha curta e sem perfil", async () => {
    const { ctx } = await novaEmpresa();
    await expect(criarUsuario(ctx, { nome: "X", email: "x@x.exemplo", senha: "123", perfis: ["TECNICO"] })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(criarUsuario(ctx, { nome: "X", email: "x@x.exemplo", senha: SENHA, perfis: [] })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("só dono gerencia usuários", async () => {
    const { ctx } = await novaEmpresa();
    const tec: Contexto = { ...ctx, perfis: ["TECNICO"] };
    await expect(criarUsuario(tec, { nome: "X", email: "x@x.exemplo", senha: SENHA, perfis: ["TECNICO"] })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(listarUsuarios(tec)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("dono não pode tirar o próprio perfil de dono nem se desativar", async () => {
    const { ctx } = await novaEmpresa();
    await expect(atualizarUsuario(ctx, ctx.usuarioId, { perfis: ["TECNICO"] })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(atualizarUsuario(ctx, ctx.usuarioId, { ativo: false })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("não enxerga nem altera usuário de outra empresa", async () => {
    const a = await novaEmpresa("aa");
    const b = await novaEmpresa("bb");
    expect((await listarUsuarios(a.ctx)).map((u) => u.email)).toEqual(["dono@aa.exemplo"]);
    await expect(atualizarUsuario(a.ctx, b.dono.id, { ativo: false })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
  });
});

describe("configuração", () => {
  beforeEach(limparBanco);

  it("ativa e desativa linha de serviço", async () => {
    const { ctx } = await novaEmpresa();
    const [linha] = await listarLinhas(ctx);
    await alternarLinha(ctx, linha.id, false);
    expect((await listarLinhas(ctx)).find((l) => l.id === linha.id)?.ativa).toBe(false);
  });

  it("altera prazo com validação", async () => {
    const { ctx } = await novaEmpresa();
    const [prazo] = await listarPrazos(ctx);
    await atualizarPrazo(ctx, prazo.id, 7);
    expect((await listarPrazos(ctx)).find((p) => p.id === prazo.id)?.valor).toBe(7);
    await expect(atualizarPrazo(ctx, prazo.id, -1)).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("altera modo de carteira e tempos", async () => {
    const { ctx, empresa } = await novaEmpresa();
    await atualizarConfigEmpresa(ctx, { modoCarteira: "COMPARTILHADA", minutosRespostaLead: 15, minutosPromessaPlantao: 40 });
    const e = await prisma.empresa.findUniqueOrThrow({ where: { id: empresa.id } });
    expect(e).toMatchObject({ modoCarteira: "COMPARTILHADA", minutosRespostaLead: 15, minutosPromessaPlantao: 40 });
  });

  it("só dono configura; outros perfis podem ler linhas", async () => {
    const { ctx } = await novaEmpresa();
    const ger: Contexto = { ...ctx, perfis: ["GESTOR_COMERCIAL"] };
    const [linha] = await listarLinhas(ger);
    await expect(alternarLinha(ger, linha.id, false)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});

describe("ajustes da revisão", () => {
  beforeEach(limparBanco);

  it("telefone e região podem ser apagados; ausentes não mudam", async () => {
    const { ctx } = await novaEmpresa();
    const u = await criarUsuario(ctx, { nome: "Ana", email: "ana@g.exemplo", senha: SENHA, perfis: ["TECNICO"], telefone: "31 9999", regiao: "Sul" });
    await atualizarUsuario(ctx, u.id, { telefone: "" });
    const [depois] = (await listarUsuarios(ctx)).filter((x) => x.id === u.id);
    expect(depois.telefone).toBeNull();
    expect(depois.regiao).toBe("Sul");
  });

  it("salvarEtapas mantém ids por posição, cria e apaga sobras; recusa linha de outra empresa", async () => {
    const a = await novaEmpresa("aa");
    const b = await novaEmpresa("bb");
    const [linha] = await listarLinhas(a.ctx);
    const antes = linha.etapas.map((e) => e.id);
    await salvarEtapas(a.ctx, linha.id, ["Primeira", "Segunda"]);
    const depois = (await listarLinhas(a.ctx)).find((l) => l.id === linha.id)!.etapas;
    expect(depois.map((e) => e.nome)).toEqual(["Primeira", "Segunda"]);
    expect(depois.map((e) => e.id)).toEqual(antes.slice(0, 2));
    await expect(salvarEtapas(b.ctx, linha.id, ["X"])).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(salvarEtapas(a.ctx, linha.id, [])).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("mensagens de validação em português", async () => {
    const { ctx } = await novaEmpresa();
    await expect(atualizarConfigEmpresa(ctx, { modoCarteira: "COMPARTILHADA", minutosRespostaLead: NaN, minutosPromessaPlantao: 30 })).rejects.toThrow(/Informe um número/);
    await expect(atualizarConfigEmpresa(ctx, { modoCarteira: "COMPARTILHADA", minutosRespostaLead: 1.5, minutosPromessaPlantao: 30 })).rejects.toThrow(/inteiros/);
  });
});
