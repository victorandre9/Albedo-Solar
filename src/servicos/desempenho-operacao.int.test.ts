import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { definirMetaOperacao, desempenhoTecnico, painelAtendimento, painelEngenharia, painelTecnicos } from "./desempenho-operacao";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00");
const MES = "2026-12";

async function cenario(slug = "op") {
  const r = await provisionarEmpresa({ nome: `Empresa ${slug}`, slug, dono: { nome: "Dono", email: `dono@${slug}.exemplo`, senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@${slug}.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const tec = await mk("Marcos", ["TECNICO"]);
  const tec2 = await mk("Diego", ["TECNICO"]);
  const eng = await mk("Engenheira", ["ENGENHEIRO"]);
  const atd = await mk("Paula", ["ATENDENTE"]);
  const vend = await mk("Carlos", ["VENDEDOR_EXTERNO"]);
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Loja", tipo: "PJ", origem: "INDICACAO" } });
  return { dono, tec, tec2, eng, atd, vend, cliente, empresaId: r.empresa.id };
}

let n = 1;
const os = (empresaId: string, clienteId: string, tecnicoId: string, criadoPorId: string, extra: Record<string, unknown>) =>
  prisma.ordemServico.create({ data: { empresaId, numero: n++, tipo: "MANUTENCAO", titulo: "OS", clienteId, tecnicoId, criadoPorId, status: "CONCLUIDA", ...extra } });

describe("metas e desempenho da operação", () => {
  beforeEach(limparBanco);

  it("técnico: OS concluídas × meta, primeira visita, retorno, pontualidade e chegada", async () => {
    const c = await cenario();
    await expect(definirMetaOperacao(c.tec, MES, c.tec.usuarioId, 30)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await definirMetaOperacao(c.eng, MES, c.tec.usuarioId, 20);
    // 3 agendadas: 2 pontuais (1 dentro da tolerância de 15 min), 1 atrasada 40 min.
    const a = await os(c.empresaId, c.cliente.id, c.tec.usuarioId, c.dono.usuarioId, { agendadaPara: br("2026-12-02"), iniciadaEm: br("2026-12-02", "09:10"), concluidaEm: br("2026-12-02", "11:00") });
    await os(c.empresaId, c.cliente.id, c.tec.usuarioId, c.dono.usuarioId, { agendadaPara: br("2026-12-03"), iniciadaEm: br("2026-12-03", "08:55"), concluidaEm: br("2026-12-03", "10:00") });
    await os(c.empresaId, c.cliente.id, c.tec.usuarioId, c.dono.usuarioId, { agendadaPara: br("2026-12-04"), iniciadaEm: br("2026-12-04", "09:40"), concluidaEm: br("2026-12-04", "11:00") });
    // Retorno de garantia da primeira (não conta na meta; derruba a primeira visita).
    await os(c.empresaId, c.cliente.id, c.tec.usuarioId, c.dono.usuarioId, { tipo: "RETORNO_GARANTIA", osOrigemId: a.id, criadaEm: br("2026-12-08"), concluidaEm: br("2026-12-09") });
    // Mês anterior não conta.
    await os(c.empresaId, c.cliente.id, c.tec.usuarioId, c.dono.usuarioId, { concluidaEm: br("2026-11-28") });
    // Chamados: um no prazo (20 min), um fora (45 min).
    for (const [i, min] of [[1, 20], [2, 45]] as const) {
      const aberto = br("2026-12-05", "10:00");
      await prisma.chamado.create({ data: {
        empresaId: c.empresaId, numero: i, nomeContato: "Cliente", telefone: "31900000000", endereco: "Rua", sintoma: "Sem luz", urgencia: "URGENTE",
        atendenteId: c.atd.usuarioId, tecnicoId: c.tec.usuarioId, abertoEm: aberto, prazoChegada: new Date(aberto.getTime() + 30 * 60_000),
        despachadoEm: new Date(aberto.getTime() + (i === 1 ? 3 : 9) * 60_000), chegadaEm: new Date(aberto.getTime() + min * 60_000), status: "RESOLVIDO",
      } });
    }

    const d = await desempenhoTecnico(c.tec, MES, c.tec.usuarioId, AGORA);
    expect(d.concluidas).toBe(3);
    expect(d.meta.meta).toBe(20);
    expect(d.retornos).toBe(1);
    expect(d.primeiraVisita).toBeCloseTo(2 / 3);
    expect(d.pontualidade).toBeCloseTo(2 / 3);
    expect(d.chamados).toBe(2);
    expect(d.chegadaNoPrazo).toBe(0.5);
    expect(d.chegadaMedianaMin).toBe(32.5);

    await expect(desempenhoTecnico(c.tec, MES, c.tec2.usuarioId, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(painelTecnicos(c.tec, MES, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const p = await painelTecnicos(c.eng, MES, AGORA);
    expect(p.tecnicos).toHaveLength(2);
    expect(p.equipe.meta).toBe(20);
    expect(p.equipe.realizado).toBe(3);

    // Atendimento: despacho mediano 6 min; meta padrão 5 min → 1 de 2 na meta.
    await expect(painelAtendimento(c.vend, MES, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const at = await painelAtendimento(c.atd, MES, AGORA);
    expect(at.total.abertos).toBe(2);
    expect(at.total.despachoMedianoMin).toBe(6);
    expect(at.total.despachoNaMeta).toBe(0.5);
    expect(at.total.chegadaNoPrazo).toBe(0.5);
    expect(at.metas.chegadaNoPrazo).toBe(0.9);
    expect(at.atendentes.find((x) => x.id === c.atd.usuarioId)?.abertos).toBe(2);
  });

  it("engenharia: laudos × meta, ART, prazo de emissão, carteira e processos", async () => {
    const c = await cenario();
    await expect(definirMetaOperacao(c.eng, MES, c.eng.usuarioId, 8)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await definirMetaOperacao(c.dono, MES, c.eng.usuarioId, 8);
    const art = await prisma.art.create({ data: { empresaId: c.empresaId, numero: "ART-1", responsavelId: c.eng.usuarioId, descricao: "SPDA", registradaEm: br("2026-12-01") } });
    const laudo = (numero: number, extra: Record<string, unknown>) =>
      prisma.laudo.create({ data: { empresaId: c.empresaId, numero, clienteId: c.cliente.id, tipo: "SPDA", titulo: "SPDA", responsavelId: c.eng.usuarioId, dataInspecao: br("2026-12-01"), ...extra } });
    await laudo(1, { status: "EMITIDO", emitidoEm: br("2026-12-03"), artId: art.id, validoAte: br("2027-12-03") });
    await laudo(2, { status: "EMITIDO", emitidoEm: br("2026-12-05"), validoAte: br("2027-12-05") });
    await laudo(3, { status: "RASCUNHO", criadoEm: br("2026-12-05") });
    // Carteira: um vencendo em ~10 dias, um vencido há ~5, um renovado (sai da carteira).
    await laudo(4, { status: "EMITIDO", dataInspecao: br("2025-12-20"), emitidoEm: br("2025-12-25"), validoAte: br("2026-12-25"), valorCentavos: 200_000 });
    const vencido = await laudo(5, { status: "EMITIDO", dataInspecao: br("2025-12-01"), emitidoEm: br("2025-12-10"), validoAte: br("2026-12-10"), valorCentavos: 150_000 });
    const renovado = await laudo(6, { status: "EMITIDO", dataInspecao: br("2025-12-01"), emitidoEm: br("2025-12-12"), validoAte: br("2026-12-12") });
    await laudo(7, { status: "RASCUNHO", renovacaoDeId: renovado.id, criadoEm: br("2026-12-14") });
    void vencido;
    // Processos: 1 com prazo vencido, 1 em exigência, 2 encerrados (1 de primeira).
    const proc = (status: "ABERTO" | "EM_ANALISE" | "EXIGENCIA" | "APROVADO", extra: Record<string, unknown> = {}) =>
      prisma.processoOrgao.create({ data: { empresaId: c.empresaId, clienteId: c.cliente.id, orgao: "CEMIG", tipo: "Ligação", status, abertoEm: br("2026-11-01"), criadoPor: c.eng.usuarioId, ...extra } });
    await proc("EM_ANALISE", { prazoResposta: br("2026-12-10") });
    await proc("EXIGENCIA");
    await proc("APROVADO", { encerradoEm: br("2026-12-01") });
    const comExigencia = await proc("APROVADO", { encerradoEm: br("2026-12-02") });
    await prisma.eventoProcesso.create({ data: { empresaId: c.empresaId, processoId: comExigencia.id, status: "EXIGENCIA", detalhe: "Faltou documento", em: br("2026-11-15"), usuarioId: c.eng.usuarioId } });

    await expect(painelEngenharia(c.atd, MES, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const p = await painelEngenharia(c.eng, MES, AGORA);
    const e = p.engenheiros[0];
    expect(e.emitidos).toBe(2);
    expect(e.meta.meta).toBe(8);
    expect(e.comArt).toBe(0.5);
    expect(e.prazoEmissaoDias).toBe(3);
    expect(e.rascunhos).toBe(2);
    expect(p.carteira.ate30.quantidade).toBe(1);
    expect(p.carteira.ate30.valorCentavos).toBe(200_000);
    expect(p.carteira.vencidos.quantidade).toBe(1);
    expect(p.processos.emAndamento).toBe(2);
    expect(p.processos.prazoVencido).toBe(1);
    expect(p.processos.emExigencia).toBe(1);
    expect(p.processos.aprovacaoDePrimeira).toBe(0.5);
  });

  it("não mistura dados de outra empresa", async () => {
    const a = await cenario("aa");
    const b = await cenario("bb");
    await os(b.empresaId, b.cliente.id, b.tec.usuarioId, b.dono.usuarioId, { concluidaEm: br("2026-12-02") });
    await expect(definirMetaOperacao(a.dono, MES, b.tec.usuarioId, 10)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    const p = await painelTecnicos(a.dono, MES, AGORA);
    expect(p.equipe.realizado).toBe(0);
    expect(p.tecnicos.map((t) => t.id)).not.toContain(b.tec.usuarioId);
  }, 20_000); // duas empresas completas (senhas com hash): passa dos 5 s em máquina lenta
});
