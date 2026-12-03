import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { marcarPonto, pontoDoDia, pedirCorrecao, decidirCorrecao, espelho, proximaMarcacao } from "./ponto";
import { cadastrarTipoEpi, entregarEpi, episDe, registrarTreinamento, situacaoEquipe, aptoParaCampo, configurarPessoas } from "./pessoas";
import { definirPlantao, despachar, abrirChamado } from "./chamados";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
// 03/12/2026 08:00 em Brasília = 11:00 UTC
const h = (hora: string, d = "2026-12-03") => new Date(`${d}T${hora}:00-03:00`);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa P", slug: "pp", dono: { nome: "Dono", email: "dono@pp.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  await prisma.empresa.update({ where: { id: r.empresa.id }, data: { treinamentosEscala: ["NR10"] } });
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@pp.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  return { dono, marcos: await mk("Marcos", ["TECNICO"]), diego: await mk("Diego", ["TECNICO"]), eng: await mk("Eng", ["ENGENHEIRO"]), at: await mk("Atend", ["ATENDENTE"]) };
}

describe("ponto gerencial", () => {
  beforeEach(limparBanco);

  it("sequência entrada → intervalo → volta → saída; hora do servidor; horas extras pela jornada", async () => {
    const c = await cenario();
    expect(await proximaMarcacao(c.marcos, h("07:55"))).toBe("ENTRADA");
    await marcarPonto(c.marcos, { latitude: -19.9, longitude: -43.9, precisaoM: 20 }, h("08:00"));
    await expect(marcarPonto(c.marcos, {}, h("08:00"))).rejects.toMatchObject({ codigo: "INVALIDO" }); // duplo toque
    await marcarPonto(c.marcos, {}, h("12:00"));
    await marcarPonto(c.marcos, {}, h("13:00"));
    await marcarPonto(c.marcos, {}, h("19:00"));
    const dia = await pontoDoDia(c.marcos, c.marcos.usuarioId, "2026-12-03");
    expect(dia.marcacoes.map((m) => m.tipo)).toEqual(["ENTRADA", "SAIDA_INTERVALO", "VOLTA_INTERVALO", "SAIDA"]);
    expect(dia.trabalhadoMin).toBe(600);
    expect(dia.extraMin).toBe(120);
    expect(await proximaMarcacao(c.marcos, h("19:05"))).toBe("ENTRADA");
  });

  it("correção: técnico pede, gestor aprova; nada é apagado", async () => {
    const c = await cenario();
    await marcarPonto(c.marcos, {}, h("08:00"));
    const p = await pedirCorrecao(c.marcos, { acao: "INCLUIR", tipo: "SAIDA", em: h("17:00"), justificativa: "Esqueci de marcar a saída" }, h("18:00"));
    await expect(decidirCorrecao(c.marcos, p.id, true)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await decidirCorrecao(c.eng, p.id, true, h("18:30"));
    const dia = await pontoDoDia(c.eng, c.marcos.usuarioId, "2026-12-03");
    expect(dia.marcacoes.map((m) => [m.tipo, m.origem])).toEqual([["ENTRADA", "APP"], ["SAIDA", "CORRECAO"]]);
    expect(dia.trabalhadoMin).toBe(540);
    // anular uma marcação deixa rastro
    const errada = dia.marcacoes[1];
    const a = await pedirCorrecao(c.eng, { acao: "ANULAR", marcacaoId: errada.id, justificativa: "Horário errado" }, h("19:00"));
    await expect(decidirCorrecao(c.eng, a.id, true)).rejects.toMatchObject({ codigo: "PROIBIDO" }); // quem pede não aprova
    await decidirCorrecao(c.dono, a.id, true);
    expect(await prisma.marcacaoPonto.count({ where: { usuarioId: c.marcos.usuarioId } })).toBe(2);
    expect((await pontoDoDia(c.eng, c.marcos.usuarioId, "2026-12-03")).marcacoes).toHaveLength(1);
    await expect(pedirCorrecao(c.marcos, { acao: "INCLUIR", tipo: "SAIDA", em: h("17:00"), justificativa: "x" }, h("19:00"))).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("técnico só vê o próprio ponto; espelho separa plantão (sobreaviso)", async () => {
    const c = await cenario();
    await expect(pontoDoDia(c.marcos, c.diego.usuarioId, "2026-12-03")).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await marcarPonto(c.marcos, {}, h("08:00"));
    await marcarPonto(c.marcos, { tipo: "SAIDA" }, h("17:00"));
    await registrarTreinamento(c.eng, { usuarioId: c.marcos.usuarioId, tipo: "NR10", realizadoEm: h("08:00", "2026-01-10") });
    await definirPlantao(c.eng, { tecnicoId: c.marcos.usuarioId, inicio: h("18:00"), fim: h("06:00", "2026-12-04") });
    const e = await espelho(c.eng, c.marcos.usuarioId, "2026-12-01", "2026-12-07");
    expect(e.totais.trabalhadoMin).toBe(540);
    expect(e.totais.extraMin).toBe(60);
    expect(e.totais.sobreavisoMin).toBe(720);
  });
});

describe("EPI e treinamentos", () => {
  beforeEach(limparBanco);

  it("entrega de EPI com troca prevista e alerta de vencimento", async () => {
    const c = await cenario();
    const luva = await cadastrarTipoEpi(c.eng, { nome: "Luva isolante classe 0", ca: "12345", validadeCA: h("08:00", "2027-06-01"), trocaDias: 180 });
    await entregarEpi(c.eng, { tipoEpiId: luva.id, usuarioId: c.marcos.usuarioId, quantidade: 1 }, h("08:00", "2026-06-10"));
    const lista = await episDe(c.marcos, c.marcos.usuarioId);
    expect(lista[0].trocarAte?.toISOString().slice(0, 10)).toBe("2026-12-07");
    await expect(entregarEpi(c.marcos, { tipoEpiId: luva.id, usuarioId: c.marcos.usuarioId, quantidade: 1 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const s = await situacaoEquipe(c.eng, h("08:00"));
    const m = s.find((x) => x.id === c.marcos.usuarioId)!;
    expect(m.epiVencendo.length).toBe(1);
  });

  it("sem NR-10 válida não entra na escala nem recebe despacho (configurável)", async () => {
    const c = await cenario();
    const agora = new Date();
    await expect(definirPlantao(c.eng, { tecnicoId: c.marcos.usuarioId, inicio: agora, fim: new Date(agora.getTime() + 3_600_000) })).rejects.toThrow(/NR-10/);
    expect(await aptoParaCampo(c.eng.empresaId, c.marcos.usuarioId, agora)).toMatchObject({ apto: false });
    const t = await registrarTreinamento(c.eng, { usuarioId: c.marcos.usuarioId, tipo: "NR10", realizadoEm: new Date(agora.getTime() - 86_400_000) });
    // validade padrão vem do prazo configurável (2 anos)
    expect(t.validoAte.getUTCFullYear() - t.realizadoEm.getUTCFullYear()).toBe(2);
    await definirPlantao(c.eng, { tecnicoId: c.marcos.usuarioId, inicio: agora, fim: new Date(agora.getTime() + 3_600_000) });
    const ch = await abrirChamado(c.at, { nomeContato: "Cliente Teste", telefone: "31988887777", endereco: "Rua A, 1", sintoma: "Sem energia", triagem: {} });
    await expect(despachar(c.at, ch.id, c.diego.usuarioId)).rejects.toThrow(/NR-10/);
    await despachar(c.at, ch.id, c.marcos.usuarioId);
    // empresa que não exige: libera
    await prisma.empresa.update({ where: { id: c.eng.empresaId }, data: { treinamentosEscala: [] } });
    expect(await aptoParaCampo(c.eng.empresaId, c.diego.usuarioId, agora)).toMatchObject({ apto: true });
  });

  it("regras do dono salvam; ninguém registra o próprio treinamento", async () => {
    const c = await cenario();
    await configurarPessoas(c.dono, { jornadaDiariaMin: 440, percHoraExtra: 60, treinamentosEscala: ["NR10", "NR35"] });
    expect(await prisma.empresa.findUniqueOrThrow({ where: { id: c.dono.empresaId } })).toMatchObject({ jornadaDiariaMin: 440, treinamentosEscala: ["NR10", "NR35"] });
    await expect(configurarPessoas(c.eng, { jornadaDiariaMin: 440, percHoraExtra: 60, treinamentosEscala: [] })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(registrarTreinamento(c.eng, { usuarioId: c.eng.usuarioId, tipo: "NR10", realizadoEm: h("08:00", "2026-01-10") })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(registrarTreinamento(c.eng, { usuarioId: c.marcos.usuarioId, tipo: "NR10", realizadoEm: h("08:00", "2026-01-10"), validoAte: h("08:00", "2099-01-01") })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});

describe("ponto que vira a meia-noite", () => {
  beforeEach(limparBanco);

  it("jornada das 22h às 02h conta no dia da entrada, sem sobra no dia seguinte", async () => {
    const c = await cenario();
    await marcarPonto(c.marcos, {}, h("22:00"));
    await marcarPonto(c.marcos, { tipo: "SAIDA" }, h("02:00", "2026-12-04"));
    expect((await pontoDoDia(c.marcos, c.marcos.usuarioId, "2026-12-03")).trabalhadoMin).toBe(240);
    expect((await pontoDoDia(c.marcos, c.marcos.usuarioId, "2026-12-04")).marcacoes).toHaveLength(0);
    const e = await espelho(c.eng, c.marcos.usuarioId, "2026-12-04", "2026-12-04");
    expect(e.dias).toHaveLength(0);
    await expect(espelho(c.eng, c.marcos.usuarioId, "2026-13-45", "2026-12-04")).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});
