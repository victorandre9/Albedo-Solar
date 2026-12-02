import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { criarItem } from "./catalogo";
import { abrirChamado, despachar, aceitarChamado, cheguei, resolverChamado } from "./chamados";
import {
  criarOS, agendaEquipe, minhaAgenda, iniciarOS, adicionarItemOS, adicionarFotoOS, assinarOS, concluirOS,
  abrirRetorno, obterOS, reagendarOS, cancelarOS, metricasOS,
} from "./ordens";
import { salvarArquivo, lerArquivo } from "./arquivos";
import { processarEventoCampo } from "./campo";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-03T12:00:00Z");
const h = (n: number) => new Date(t0.getTime() + n * 3_600_000);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa S", slug: "ss", dono: { nome: "Dono", email: "dono@ss.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@ss.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const atend = await mk("Atend", ["ATENDENTE"]);
  const marcos = await mk("Marcos", ["TECNICO"]);
  const diego = await mk("Diego", ["TECNICO"]);
  const cli = await criarCliente(dono, { nome: "Cliente S", tipo: "PF", whatsapp: "31999990000", imovel: { logradouro: "Rua A", bairro: "Sion", cidade: "BH", uf: "MG" } });
  const serv = await criarItem(dono, { tipo: "SERVICO", nome: "Instalar chuveiro", precoCentavos: 15000, custoCentavos: 5000, garantiaDias: 90 });
  const prod = await criarItem(dono, { tipo: "PRODUTO", nome: "Cabo 6mm", unidade: "m", precoCentavos: 900, custoCentavos: 450 });
  return { dono, atend, marcos, diego, cli, serv, prod };
}

describe("ordens de serviço", () => {
  beforeEach(limparBanco);

  it("cria e agenda; agenda da equipe e do técnico", async () => {
    const c = await cenario();
    const os = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Chuveiro novo", clienteId: c.cli.id, tecnicoId: c.marcos.usuarioId, agendadaPara: h(2), duracaoMin: 60 });
    expect(os.numero).toBe(1);
    const ag = await agendaEquipe(c.atend, "2026-12-03");
    expect(ag.find((t) => t.id === c.marcos.usuarioId)?.ordens.map((o) => o.id)).toEqual([os.id]);
    expect((await minhaAgenda(c.marcos, "2026-12-03")).map((o) => o.id)).toEqual([os.id]);
    expect(await minhaAgenda(c.diego, "2026-12-03")).toHaveLength(0);
    await reagendarOS(c.atend, os.id, { tecnicoId: c.diego.usuarioId, agendadaPara: h(5) });
    expect((await minhaAgenda(c.diego, "2026-12-03")).map((o) => o.id)).toEqual([os.id]);
  });

  it("execução: iniciar, itens do catálogo e avulsos, fotos, assinatura e conclusão com garantia", async () => {
    const c = await cenario();
    const os = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Chuveiro", clienteId: c.cli.id, tecnicoId: c.marcos.usuarioId, agendadaPara: h(1) });
    await expect(concluirOS(c.marcos, os.id, { relatorio: "x feito" }, h(2))).rejects.toMatchObject({ codigo: "INVALIDO" });
    await iniciarOS(c.marcos, os.id, h(1));
    await adicionarItemOS(c.marcos, os.id, { itemCatalogoId: c.serv.id, quantidade: 1 });
    await adicionarItemOS(c.marcos, os.id, { itemCatalogoId: c.prod.id, quantidade: 4.5 });
    await adicionarItemOS(c.marcos, os.id, { descricao: "Terminal avulso", quantidade: 2 });
    const foto = await salvarArquivo(c.marcos, { tipo: "image/jpeg", dados: JPEG });
    await adicionarFotoOS(c.marcos, os.id, { arquivoId: foto.id, momento: "ANTES" });
    await expect(concluirOS(c.marcos, os.id, { relatorio: "Instalado" }, h(2))).rejects.toThrow(/assinatura/i);
    const ass = await salvarArquivo(c.marcos, { tipo: "image/png", dados: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(50)]) });
    await assinarOS(c.marcos, os.id, { arquivoId: ass.id, nome: "Cliente S" });
    await concluirOS(c.marcos, os.id, { relatorio: "Instalado e testado" }, h(2));
    const f = await obterOS(c.dono, os.id);
    expect(f.status).toBe("CONCLUIDA");
    expect(f.itens).toHaveLength(3);
    expect(f.totais).toMatchObject({ totalCentavos: 15000 + 4050, custoCentavos: 5000 + 2025 });
    expect(f.garantiaAte?.getTime()).toBe(h(2).getTime() + 90 * 86_400_000);
  });

  it("arquivo: só imagem, tamanho máximo e só da própria empresa", async () => {
    const c = await cenario();
    await expect(salvarArquivo(c.marcos, { tipo: "application/pdf", dados: JPEG })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(salvarArquivo(c.marcos, { tipo: "image/jpeg", dados: Buffer.from("texto qualquer") })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(salvarArquivo(c.marcos, { tipo: "image/jpeg", dados: Buffer.concat([JPEG, Buffer.alloc(700_000)]) })).rejects.toMatchObject({ codigo: "INVALIDO" });
    const a = await salvarArquivo(c.marcos, { tipo: "image/jpeg", dados: JPEG });
    expect((await lerArquivo(c.dono, a.id))?.dados.length).toBe(JPEG.length);
    const outra = await provisionarEmpresa({ nome: "Outra", slug: "outra", dono: { nome: "Dono Outra", email: "d@outra.exemplo", senha: SENHA } });
    expect(await lerArquivo({ ...c.dono, empresaId: outra.empresa.id }, a.id)).toBeNull();
  });

  it("técnico só mexe na própria OS; atendimento de plantão gera OS no despacho e conclui ao resolver", async () => {
    const c = await cenario();
    const os = await criarOS(c.atend, { tipo: "MANUTENCAO", titulo: "Revisão", clienteId: c.cli.id, tecnicoId: c.marcos.usuarioId });
    await expect(iniciarOS(c.diego, os.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    const ch = await abrirChamado(c.atend, { clienteId: c.cli.id, nomeContato: "J", telefone: "31999990000", sintoma: "Sem luz", triagem: {} }, t0);
    await despachar(c.atend, ch.id, c.marcos.usuarioId, t0);
    const comOS = await prisma.chamado.findUniqueOrThrow({ where: { id: ch.id } });
    expect(comOS.osId).toBeTruthy();
    await aceitarChamado(c.marcos, ch.id, t0);
    await cheguei(c.marcos, ch.id, null, h(0.4));
    await expect(resolverChamado(c.marcos, ch.id, "Disjuntor trocado", h(1))).rejects.toMatchObject({ codigo: "INVALIDO" });
    await resolverChamado(c.marcos, ch.id, "Disjuntor trocado", h(1), "Cliente ausente");
    const osPlantao = await prisma.ordemServico.findUniqueOrThrow({ where: { id: comOS.osId! } });
    expect(osPlantao).toMatchObject({ status: "CONCLUIDA", tipo: "ATENDIMENTO", tecnicoId: c.marcos.usuarioId });
    expect(osPlantao.relatorio).toContain("Sem assinatura: Cliente ausente");
  });

  it("retorno em garantia aponta para a original e conta retrabalho", async () => {
    const c = await cenario();
    const os = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Chuveiro", clienteId: c.cli.id, tecnicoId: c.marcos.usuarioId, agendadaPara: h(1) });
    await iniciarOS(c.marcos, os.id, h(1));
    await adicionarItemOS(c.marcos, os.id, { itemCatalogoId: c.serv.id, quantidade: 1 });
    await concluirOS(c.marcos, os.id, { relatorio: "Feito", semAssinatura: "Cliente ausente, porteiro recebeu" }, h(2));
    const ret = await abrirRetorno(c.atend, os.id, { motivo: "Chuveiro desarmando", agendadaPara: h(48) }, h(24));
    expect(ret).toMatchObject({ tipo: "RETORNO_GARANTIA", osOrigemId: os.id });
    const m = await metricasOS(c.dono, h(-24), h(72));
    expect(m).toMatchObject({ concluidas: 1, retornos: 1, retrabalho: 1, primeiraVisita: 0 });
    await cancelarOS(c.atend, ret.id, "Cliente cancelou");
    await expect(cancelarOS(c.atend, ret.id, "de novo")).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});

describe("eventos de campo (sem sinal)", () => {
  beforeEach(limparBanco);

  it("mesmo evento reenviado não duplica", async () => {
    const c = await cenario();
    const os = await criarOS(c.atend, { tipo: "INSTALACAO", titulo: "Chuveiro", clienteId: c.cli.id, tecnicoId: c.marcos.usuarioId });
    await iniciarOS(c.marcos, os.id);
    const ev = { id: "c1a2b3c4-0000-4000-8000-000000000001", tipo: "ITEM" as const, osId: os.id, dados: { itemCatalogoId: c.prod.id, quantidade: 2 } };
    expect(await processarEventoCampo(c.marcos, ev)).toBe("PROCESSADO");
    expect(await processarEventoCampo(c.marcos, ev)).toBe("JA_RECEBIDO");
    expect((await obterOS(c.marcos, os.id)).itens).toHaveLength(1);
  });
});

describe("acesso a arquivos por perfil", () => {
  beforeEach(limparBanco);

  it("técnico não lê nem usa arquivo de outro técnico; escritório lê", async () => {
    const c = await cenario();
    const a = await salvarArquivo(c.marcos, { tipo: "image/jpeg", dados: JPEG });
    expect(await lerArquivo(c.diego, a.id)).toBeNull();
    expect(await lerArquivo(c.atend, a.id)).not.toBeNull();
    const os = await criarOS(c.atend, { tipo: "MANUTENCAO", titulo: "Rev", clienteId: c.cli.id, tecnicoId: c.diego.usuarioId });
    await iniciarOS(c.diego, os.id);
    await expect(adicionarFotoOS(c.diego, os.id, { arquivoId: a.id, momento: "ANTES" })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });
});
