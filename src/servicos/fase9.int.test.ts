import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarContrato, gerarOsDevidas, mudarStatusContrato, mesesNoPeriodo, obterContrato, proximaVisitaApos, receitaContratos } from "./contratos";
import { lancar, marcarPago, movimentos, resultado, exportarCsv, celula, cancelarLancamento } from "./financeiro";
import { indicadoresDono, decidaHoje, resumoComparavel } from "./indicadores";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa C", slug: "cc", dono: { nome: "Dono", email: "dono@cc.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@cc.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const fin = await mk("Fin", ["FINANCEIRO"]);
  const gc = await mk("Gestor", ["GESTOR_COMERCIAL"]);
  const tec = await mk("Tec", ["TECNICO"]);
  const at = await mk("Atend", ["ATENDENTE"]);
  await prisma.usuario.update({ where: { id: tec.usuarioId }, data: { custoHoraCentavos: 5000 } });
  const cliente = await prisma.cliente.create({ data: { empresaId: r.empresa.id, nome: "Loja Exemplo", tipo: "PJ", origem: "INDICACAO" } });
  const comercial = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: r.empresa.id, tipo: "COMERCIAL" } });
  const resid = await prisma.linhaServico.findFirstOrThrow({ where: { empresaId: r.empresa.id, tipo: "RESIDENCIAL" } });
  return { dono, fin, gc, tec, at, cliente, comercial, resid };
}

describe("contratos de manutenção", () => {
  beforeEach(limparBanco);

  it("gera a OS da visita com antecedência, uma vez só, e avança a próxima", async () => {
    const c = await cenario();
    await expect(criarContrato(c.tec, { clienteId: c.cliente.id, titulo: "Manutenção loja", escopo: "Revisão do QDG", valorMensalCentavos: 80000, intervaloMeses: 1, inicio: br("2026-12-01") })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const k = await criarContrato(c.gc, { clienteId: c.cliente.id, linhaId: c.comercial.id, titulo: "Manutenção loja", escopo: "Revisão do QDG e iluminação", valorMensalCentavos: 80000, intervaloMeses: 1, tecnicoId: c.tec.usuarioId, inicio: br("2026-12-01"), primeiraVisita: br("2026-12-10") });
    expect(k.numero).toBe(1);
    expect(await gerarOsDevidas(c.at, br("2026-12-01"))).toBe(0); // fora da janela de 7 dias
    const [a, b] = await Promise.all([gerarOsDevidas(c.at, br("2026-12-04")), gerarOsDevidas(c.at, br("2026-12-04"))]);
    expect(a + b).toBe(1);
    const det = await obterContrato(c.gc, k.id);
    expect(det.ordens).toHaveLength(1);
    expect(det.ordens[0].agendadaPara).toEqual(br("2026-12-10"));
    expect(det.proximaVisita).toEqual(br("2027-01-10"));
    const os = await prisma.ordemServico.findFirstOrThrow({ where: { contratoId: k.id } });
    expect(os).toMatchObject({ tipo: "MANUTENCAO", tecnicoId: c.tec.usuarioId, descricao: "Revisão do QDG e iluminação" });
  });

  it("visitas muito atrasadas não viram enxurrada de OS; suspenso não gera; fim encerra", async () => {
    const c = await cenario();
    const k = await criarContrato(c.gc, { clienteId: c.cliente.id, titulo: "Antigo", escopo: "Revisão mensal", valorMensalCentavos: 1000, intervaloMeses: 1, inicio: br("2026-01-05") });
    expect(await gerarOsDevidas(c.dono, br("2026-12-03"))).toBe(2); // novembro (atraso < 30 d) e a de 05/12 (na janela)
    expect((await obterContrato(c.gc, k.id)).proximaVisita).toEqual(br("2027-01-05"));
    await mudarStatusContrato(c.gc, k.id, { status: "SUSPENSO", motivo: "Loja em reforma" });
    expect(await gerarOsDevidas(c.dono, br("2027-01-03"))).toBe(0);
    await expect(mudarStatusContrato(c.gc, k.id, { status: "ENCERRADO" })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await mudarStatusContrato(c.gc, k.id, { status: "ATIVO" });
    const curto = await criarContrato(c.gc, { clienteId: c.cliente.id, titulo: "Curto", escopo: "Revisão única", valorMensalCentavos: 0, intervaloMeses: 12, inicio: br("2026-12-01"), fim: br("2027-06-01") });
    await gerarOsDevidas(c.dono, br("2026-12-01"));
    await gerarOsDevidas(c.dono, br("2027-12-01"));
    expect((await prisma.contrato.findUniqueOrThrow({ where: { id: curto.id } })).status).toBe("ENCERRADO");
  });

  it("dia da visita fixo: 31 vira fim de fevereiro e volta a 31; noite não pula mês", () => {
    let v = br("2027-01-31");
    const seq = [];
    for (let i = 0; i < 3; i++) { v = proximaVisitaApos(v, 1, 31); seq.push(v.toISOString()); }
    expect(seq).toEqual([br("2027-02-28").toISOString(), br("2027-03-31").toISOString(), br("2027-04-30").toISOString()]);
    expect(proximaVisitaApos(br("2027-03-30", "22:00"), 1, 30).toISOString()).toBe(br("2027-04-30", "22:00").toISOString());
  });

  it("suspensão tira receita só dos meses suspensos", async () => {
    const c = await cenario();
    const k = await criarContrato(c.gc, { clienteId: c.cliente.id, titulo: "Receita", escopo: "Revisão mensal", valorMensalCentavos: 1000, intervaloMeses: 1, inicio: br("2026-09-01") });
    await mudarStatusContrato(c.gc, k.id, { status: "SUSPENSO", motivo: "Reforma" }, br("2026-10-15"));
    await mudarStatusContrato(c.gc, k.id, { status: "ATIVO" }, br("2026-11-20"));
    const meses = (await receitaContratos(c.dono.empresaId, br("2026-09-01", "00:00"), br("2027-01-01", "00:00"))).map((m) => m.mes.toISOString().slice(0, 7));
    expect(meses).toEqual(["2026-09", "2026-10", "2026-12"]); // novembro começou suspenso
  });

  it("meses do período no fuso de Brasília", () => {
    expect(mesesNoPeriodo(br("2026-11-01", "00:00"), br("2027-01-01", "00:00")).map((m) => m.ini.toISOString())).toEqual(["2026-11-01T03:00:00.000Z", "2026-12-01T03:00:00.000Z"]);
  });
});

describe("financeiro gerencial", () => {
  beforeEach(limparBanco);

  async function osConcluida(c: Awaited<ReturnType<typeof cenario>>, extra: { linhaId?: string; contratoId?: string; numero: number; preco: number; custo: number; ini: Date; fim: Date }) {
    return prisma.ordemServico.create({
      data: {
        empresaId: c.dono.empresaId, numero: extra.numero, tipo: "ATENDIMENTO", titulo: `OS ${extra.numero}`, clienteId: c.cliente.id, linhaId: extra.linhaId, contratoId: extra.contratoId,
        tecnicoId: c.tec.usuarioId, status: "CONCLUIDA", iniciadaEm: extra.ini, concluidaEm: extra.fim, criadoPorId: c.dono.usuarioId,
        itens: { create: [{ empresaId: c.dono.empresaId, descricao: "Serviço", quantidade: 1, precoUnitCentavos: extra.preco, custoUnitCentavos: extra.custo }] },
      },
    });
  }

  it("resultado do período junta OS, contratos, manuais e frota; margem por linha com rateio", async () => {
    const c = await cenario();
    await osConcluida(c, { numero: 1, linhaId: c.resid.id, preco: 100000, custo: 30000, ini: br("2026-12-02", "08:00"), fim: br("2026-12-02", "10:00") });
    const k = await criarContrato(c.gc, { clienteId: c.cliente.id, linhaId: c.comercial.id, titulo: "Loja", escopo: "Revisão mensal", valorMensalCentavos: 50000, intervaloMeses: 1, inicio: br("2026-11-15") });
    await osConcluida(c, { numero: 2, linhaId: c.comercial.id, contratoId: k.id, preco: 99999, custo: 5000, ini: br("2026-12-03", "08:00"), fim: br("2026-12-03", "09:00") });
    await lancar(c.fin, { tipo: "DESPESA", categoria: "Aluguel e escritório", descricao: "Aluguel dez", valorCentavos: 30000, competencia: br("2026-12-05"), vencimento: br("2026-12-10") });
    await expect(lancar(c.gc, { tipo: "DESPESA", categoria: "Marketing", descricao: "x anúncio", valorCentavos: 100, competencia: br("2026-12-05") })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(lancar(c.fin, { tipo: "DESPESA", categoria: "Imposto", descricao: "x", valorCentavos: 100, competencia: br("2026-12-05") })).rejects.toMatchObject({ codigo: "INVALIDO" });
    const v = await prisma.veiculo.create({ data: { empresaId: c.dono.empresaId, placa: "ABC1D23", modelo: "Fiorino" } });
    await prisma.abastecimento.create({ data: { empresaId: c.dono.empresaId, veiculoId: v.id, tecnicoId: c.tec.usuarioId, km: 1000, litros: 30, valorCentavos: 20000, em: br("2026-12-03") } });

    const de = br("2026-12-01", "00:00");
    const ate = br("2027-01-01", "00:00");
    const r = await resultado(c.fin, de, ate);
    // receita: OS avulsa 1000 + contrato 500 (dez) — OS do contrato não soma receita própria
    expect(r.receitaCentavos).toBe(150000);
    // custo: material 300 + 50, mão de obra 2h e 1h a R$ 50, aluguel 300, frota 200
    expect(r.custoCentavos).toBe(30000 + 5000 + 10000 + 5000 + 30000 + 20000);
    const resid = r.porLinha.find((l) => l.id === c.resid.id)!;
    // rateio do custo geral (aluguel + frota = 500) pela receita: residencial tem 2/3
    expect(resid.rateioCentavos).toBe(33333);
    expect(resid.custoCentavos).toBe(30000 + 10000 + 33333);
    expect(resid.ticketMedioCentavos).toBe(100000);
    await expect(resultado(c.gc, de, ate)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("baixa e cancelamento de lançamento; cancelado sai do resultado", async () => {
    const c = await cenario();
    const l = await lancar(c.fin, { tipo: "RECEITA", categoria: "Venda de produto", descricao: "Venda balcão", valorCentavos: 1500, competencia: br("2026-12-05") });
    await marcarPago(c.fin, l.id, br("2026-12-06"));
    await expect(marcarPago(c.fin, l.id)).rejects.toMatchObject({ codigo: "INVALIDO" });
    await cancelarLancamento(c.fin, l.id);
    expect(await movimentos(c.dono.empresaId, br("2026-12-01", "00:00"), br("2027-01-01", "00:00"))).toHaveLength(0);
  });

  it("planilha: separador ;, vírgula decimal e fórmula neutralizada", async () => {
    const c = await cenario();
    await lancar(c.fin, { tipo: "DESPESA", categoria: "Outra despesa", descricao: "=HYPERLINK(\"x\")", valorCentavos: 123456, competencia: br("2026-12-05") });
    const csv = await exportarCsv(c.fin, br("2026-12-01", "00:00"), br("2027-01-01", "00:00"));
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("Não é documento fiscal");
    expect(csv).toContain(";1234,56;");
    expect(csv).not.toMatch(/;=HYPERLINK/);
    expect(celula("-2+3")).toBe("'-2+3");
    expect(celula('a;b"c')).toBe('"a;b""c"');
  });
});

describe("indicadores do dono", () => {
  beforeEach(limparBanco);

  it("calcula com dados reais; financeiro e gestor veem, técnico não", async () => {
    const c = await cenario();
    const de = br("2026-12-01", "00:00");
    const ate = br("2027-01-01", "00:00");
    await prisma.chamado.create({ data: { empresaId: c.dono.empresaId, numero: 1, nomeContato: "A", telefone: "31999990000", endereco: "Rua A", sintoma: "Sem luz", urgencia: "URGENTE", atendenteId: c.at.usuarioId, abertoEm: br("2026-12-02", "10:00"), prazoChegada: br("2026-12-02", "10:30"), chegadaEm: br("2026-12-02", "10:20") } });
    await prisma.chamado.create({ data: { empresaId: c.dono.empresaId, numero: 2, nomeContato: "B", telefone: "31999990001", endereco: "Rua B", sintoma: "Sem luz", urgencia: "URGENTE", atendenteId: c.at.usuarioId, abertoEm: br("2026-12-03", "10:00"), prazoChegada: br("2026-12-03", "10:30"), chegadaEm: br("2026-12-03", "10:40") } });
    await prisma.lead.create({ data: { empresaId: c.dono.empresaId, nome: "Lead", origem: "GOOGLE", bairro: "Sion", criadoEm: br("2026-12-02") } });
    const ind = await indicadoresDono(c.gc, de, ate, br("2026-12-15"));
    expect(ind.plantao).toMatchObject({ atendidos: 2, mediaMin: 30, dentroDoPrazo: 0.5 });
    expect(ind.origem.leadsPorCanal).toEqual([{ nome: "GOOGLE", quantidade: 1 }]);
    expect(ind.seguranca.total).toBe(1);
    await expect(indicadoresDono(c.tec, de, ate)).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(indicadoresDono(c.fin, de, br("2027-06-01"))).rejects.toMatchObject({ codigo: "INVALIDO" });
    expect(Array.isArray(await decidaHoje(c.fin, br("2026-12-15")))).toBe(true);

    // Comparativo usa exatamente as mesmas fórmulas do painel.
    await lancar(c.fin, { tipo: "RECEITA", categoria: "Venda de produto", descricao: "Venda exemplo", valorCentavos: 100000, competencia: br("2026-12-05") });
    const cheio = await indicadoresDono(c.gc, de, ate, br("2026-12-15"));
    const resumo = await resumoComparavel(c.gc, de, ate, br("2026-12-15"));
    expect(resumo).toEqual({
      receitaCentavos: cheio.receitaPorLinha.receitaCentavos, margem: cheio.receitaPorLinha.margem, plantao: cheio.plantao,
      primeiraVisita: cheio.primeiraVisita.taxa, conversao: cheio.conversao.geral.taxa,
    });
    expect(resumo.receitaCentavos).toBe(100000);
    await expect(resumoComparavel(c.tec, de, ate)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});
