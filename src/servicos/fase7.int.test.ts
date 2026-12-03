import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarProjeto, avancarEtapa, obterProjeto, listarProjetos, projetoDoOrcamento } from "./projetos";
import { abrirProcesso, mudarStatusProcesso, listarProcessos, diasParadosPorOrgao } from "./orgaos";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-01T12:00:00Z");
const dia = (n: number) => new Date(t0.getTime() + n * 86_400_000);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa O", slug: "oo", dono: { nome: "Dono", email: "dono@oo.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@oo.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const eng = await mk("Eng", ["ENGENHEIRO"]);
  const tec = await mk("Tec", ["TECNICO"]);
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Cliente Obra", tipo: "PF" } });
  const solar = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: r.empresa.id, tipo: "ENERGIA_SOLAR" } });
  return { dono, eng, tec, cliente, solar };
}

describe("projetos e obras", () => {
  beforeEach(limparBanco);

  it("cria com as etapas da linha e avança até concluir", async () => {
    const c = await cenario();
    const p = await criarProjeto(c.eng, { clienteId: c.cliente.id, linhaId: c.solar.id, titulo: "Solar 5 kWp", valorCentavos: 2_500_000 }, t0);
    expect(p.numero).toBe(1);
    const det = await obterProjeto(c.eng, p.id);
    expect(det.etapas[0]).toMatchObject({ nome: "Lead", iniciadaEm: t0 });
    expect(det.etapas.length).toBe(10);
    await expect(criarProjeto(c.tec, { clienteId: c.cliente.id, linhaId: c.solar.id, titulo: "X obra", valorCentavos: 0 })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await avancarEtapa(c.eng, p.id, { observacao: "Conta recebida" }, dia(2));
    const d2 = await obterProjeto(c.eng, p.id);
    expect(d2.etapas[0].concluidaEm).toEqual(dia(2));
    expect(d2.atual?.nome).toBe("Conta de luz");
    for (let i = 0; i < 9; i++) await avancarEtapa(c.eng, p.id, {}, dia(3 + i));
    expect((await obterProjeto(c.eng, p.id)).status).toBe("CONCLUIDO");
    await expect(avancarEtapa(c.eng, p.id, {}, dia(20))).rejects.toMatchObject({ codigo: "INVALIDO" });
    const lista = await listarProjetos(c.eng, { status: "CONCLUIDO" });
    expect(lista).toHaveLength(1);
  });

  it("orçamento aprovado de linha com fluxo de projeto abre a obra uma vez só", async () => {
    const c = await cenario();
    const orc = await prisma.orcamento.create({ data: { empresaId: c.dono.empresaId, numero: 1, clienteId: c.cliente.id, linhaId: c.solar.id, vendedorId: c.dono.usuarioId, titulo: "Solar", status: "APROVADO", tokenPublico: "tok-teste-projeto" } });
    const a = await prisma.$transaction((tx) => projetoDoOrcamento(tx, orc.id, t0));
    const b = await prisma.$transaction((tx) => projetoDoOrcamento(tx, orc.id, t0));
    expect(a?.id).toBeTruthy();
    expect(b?.id).toBe(a?.id);
    expect(await prisma.projeto.count()).toBe(1);
    // linha de projeto sem etapas: aprovação segue, sem obra
    await prisma.etapaLinha.deleteMany({ where: { linhaId: c.solar.id } });
    const orc2 = await prisma.orcamento.create({ data: { empresaId: c.dono.empresaId, numero: 2, clienteId: c.cliente.id, linhaId: c.solar.id, vendedorId: c.dono.usuarioId, titulo: "Solar 2", status: "APROVADO", tokenPublico: "tok-teste-projeto-2" } });
    expect(await prisma.$transaction((tx) => projetoDoOrcamento(tx, orc2.id, t0))).toBeNull();
    await expect(criarProjeto(c.eng, { clienteId: c.cliente.id, linhaId: c.solar.id, titulo: "Sem etapas", valorCentavos: 0 })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});

describe("concessionária e órgãos", () => {
  beforeEach(limparBanco);

  it("processo com prazo configurável, histórico e dias parados por órgão", async () => {
    const c = await cenario();
    const p = await criarProjeto(c.eng, { clienteId: c.cliente.id, linhaId: c.solar.id, titulo: "Solar", valorCentavos: 0 }, t0);
    const pr = await abrirProcesso(c.eng, { projetoId: p.id, orgao: "CEMIG", tipo: "Microgeração", protocolo: "EX-123" }, t0);
    expect(pr.clienteId).toBe(c.cliente.id);
    expect(pr.prazoResposta?.toISOString()).toBe(dia(30).toISOString());
    await mudarStatusProcesso(c.eng, pr.id, { status: "EXIGENCIA", detalhe: "Faltou diagrama unifilar" }, dia(10));
    await mudarStatusProcesso(c.eng, pr.id, { status: "EM_ANALISE", detalhe: "Reenviado" }, dia(14));
    await mudarStatusProcesso(c.eng, pr.id, { status: "APROVADO", detalhe: "Parecer de acesso", parecerValidoAte: dia(120) }, dia(20));
    await expect(mudarStatusProcesso(c.eng, pr.id, { status: "EM_ANALISE", detalhe: "x" }, dia(21))).rejects.toMatchObject({ codigo: "INVALIDO" });
    const ind = await diasParadosPorOrgao(c.eng, dia(-1), dia(30));
    // esperando a CEMIG: 0→10 e 14→20 = 16 dias; exigência (nossa) fica separada: 4
    expect(ind.find((x) => x.orgao === "CEMIG")).toMatchObject({ diasOrgao: 16, diasNossos: 4, processos: 1 });
    expect(await listarProcessos(c.eng, { abertos: true })).toHaveLength(0);
    await expect(abrirProcesso(c.tec, { clienteId: c.cliente.id, orgao: "PREFEITURA", tipo: "Alvará" })).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("processo atrasado aparece primeiro", async () => {
    const c = await cenario();
    const velho = await abrirProcesso(c.eng, { clienteId: c.cliente.id, orgao: "BOMBEIROS", tipo: "AVCB" }, dia(-60));
    await abrirProcesso(c.eng, { clienteId: c.cliente.id, orgao: "PREFEITURA", tipo: "Alvará" }, t0);
    const l = await listarProcessos(c.eng, { abertos: true }, t0);
    expect(l[0]).toMatchObject({ id: velho.id, atrasado: true });
    expect(l[0].diasParado).toBe(60);
  });
});
