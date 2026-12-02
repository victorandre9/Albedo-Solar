import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import {
  reconhecerTelefone, abrirChamado, filaChamados, plantonistas, despachar, aceitarChamado, cheguei, resolverChamado,
  cancelarChamado, definirPlantao, trocarPlantao, listarEscala, registrarPosicao, chamadoAtual, metricasPlantao,
} from "./chamados";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
const t0 = new Date("2026-12-02T23:00:00Z");
const min = (n: number) => new Date(t0.getTime() + n * 60_000);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa P", slug: "pp", dono: { nome: "Dono", email: "dono@pp.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string, perfis: Contexto["perfis"]) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@pp.exemplo`, senha: SENHA, perfis });
    return { ...dono, usuarioId: u.id, perfis, nome } as Contexto;
  };
  const atend = await mk("Atendente", ["ATENDENTE"]);
  const marcos = await mk("Marcos", ["TECNICO"]);
  const diego = await mk("Diego", ["TECNICO"]);
  const vend = await mk("Vend", ["VENDEDOR_EXTERNO"]);
  const cli = await criarCliente(dono, { nome: "Padaria", tipo: "PJ", telefone: "(31) 3333-4444", imovel: { logradouro: "Rua A", numero: "1", bairro: "Savassi", cidade: "BH", uf: "MG", latitude: -19.9386, longitude: -43.9349 } as never });
  return { dono, atend, marcos, diego, vend, cli };
}

describe("chamados do plantão", () => {
  beforeEach(limparBanco);

  it("reconhece o cliente pelo telefone, abre com prazo da promessa e triagem", async () => {
    const c = await cenario();
    const achados = await reconhecerTelefone(c.atend, "31 3333 4444");
    expect(achados.map((x) => x.nome)).toEqual(["Padaria"]);
    const ch = await abrirChamado(c.atend, { clienteId: c.cli.id, imovelId: achados[0].imoveis[0].id, nomeContato: "Seu João", telefone: "3133334444", sintoma: "Disjuntor desarmando", triagem: { disjuntorDesarmando: true } }, t0);
    expect(ch).toMatchObject({ numero: 1, urgencia: "URGENTE", status: "ABERTO", bairro: "Savassi", latitude: -19.9386 });
    expect(ch.prazoChegada.getTime()).toBe(min(30).getTime());
    expect(ch.endereco).toContain("Rua A, 1");
  });

  it("sem cliente usa endereço digitado; técnico e vendedor externo não abrem", async () => {
    const c = await cenario();
    const ch = await abrirChamado(c.atend, { nomeContato: "Maria", telefone: "31999990000", endereco: "Rua X, 50", bairro: "Buritis", sintoma: "Faísca na tomada", triagem: { faisca: true } }, t0);
    expect(ch.urgencia).toBe("EMERGENCIA");
    await expect(abrirChamado(c.marcos, { nomeContato: "X", telefone: "31999990000", endereco: "R", sintoma: "x", triagem: {} })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    await expect(abrirChamado(c.atend, { nomeContato: "Maria", telefone: "31999990000", sintoma: "Sem endereço", triagem: {} })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("fila ordenada pelo prazo com segundos restantes; escala define plantonistas com distância", async () => {
    const c = await cenario();
    await definirPlantao(c.dono, { tecnicoId: c.marcos.usuarioId, inicio: min(-60), fim: min(600) });
    await registrarPosicao(c.marcos, { lat: -19.9227, lng: -43.9451 }, t0);
    const a = await abrirChamado(c.atend, { clienteId: c.cli.id, nomeContato: "J", telefone: "3133334444", sintoma: "Sem luz", triagem: { semLuzImovel: true } }, t0);
    await abrirChamado(c.atend, { nomeContato: "K", telefone: "31999990000", endereco: "Rua Y", sintoma: "Choque", triagem: { choque: true } }, min(5));
    const f = await filaChamados(c.atend, min(10));
    expect(f.map((x) => x.id)[0]).toBe(a.id);
    expect(f[0].segundosRestantes).toBe(20 * 60);
    const p = await plantonistas(c.atend, a.id, min(10));
    expect(p[0]).toMatchObject({ id: c.marcos.usuarioId, deEscala: true, ocupado: false });
    expect(p[0].distanciaKm).toBeGreaterThan(1);
    expect(p.find((x) => x.id === c.diego.usuarioId)?.deEscala).toBe(false);
  });

  it("fluxo do técnico: despacho, aceitar e ir, cheguei com GPS e resolver", async () => {
    const c = await cenario();
    const ch = await abrirChamado(c.atend, { clienteId: c.cli.id, nomeContato: "J", telefone: "3133334444", sintoma: "Sem luz", triagem: {} }, t0);
    await despachar(c.atend, ch.id, c.marcos.usuarioId, min(2));
    expect((await chamadoAtual(c.marcos))?.id).toBe(ch.id);
    await expect(aceitarChamado(c.diego, ch.id)).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await aceitarChamado(c.marcos, ch.id, min(3));
    await cheguei(c.marcos, ch.id, { lat: -19.9386, lng: -43.9349 }, min(26));
    await expect(resolverChamado(c.marcos, ch.id, "")).rejects.toMatchObject({ codigo: "INVALIDO" });
    await resolverChamado(c.marcos, ch.id, "Troca de disjuntor 40 A", min(50), "Cliente idoso, sem condição de assinar");
    const fim = await prisma.chamado.findUniqueOrThrow({ where: { id: ch.id } });
    expect(fim).toMatchObject({ status: "RESOLVIDO", solucao: "Troca de disjuntor 40 A" });
    expect(await chamadoAtual(c.marcos)).toBeNull();
    const m = await metricasPlantao(c.dono, min(-60), min(120));
    expect(m).toMatchObject({ atendidos: 1, chegadaMediaMin: 26, dentroDoPrazo: 1 });
  });

  it("despachar só para técnico ativo; cancelar com motivo", async () => {
    const c = await cenario();
    const ch = await abrirChamado(c.atend, { clienteId: c.cli.id, nomeContato: "J", telefone: "3133334444", sintoma: "Sem luz", triagem: {} }, t0);
    await expect(despachar(c.atend, ch.id, c.vend.usuarioId)).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(cancelarChamado(c.atend, ch.id, "")).rejects.toMatchObject({ codigo: "INVALIDO" });
    await cancelarChamado(c.atend, ch.id, "Cliente resolveu sozinho");
    expect((await filaChamados(c.atend, min(1)))).toHaveLength(0);
  });
});

describe("escala de plantão", () => {
  beforeEach(limparBanco);

  it("cria, valida período e registra troca com motivo", async () => {
    const c = await cenario();
    await expect(definirPlantao(c.dono, { tecnicoId: c.marcos.usuarioId, inicio: min(60), fim: min(0) })).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(definirPlantao(c.atend, { tecnicoId: c.marcos.usuarioId, inicio: min(0), fim: min(60) })).rejects.toMatchObject({ codigo: "PROIBIDO" });
    const e = await definirPlantao(c.dono, { tecnicoId: c.marcos.usuarioId, inicio: min(0), fim: min(720) });
    await trocarPlantao(c.dono, e.id, c.diego.usuarioId, "Marcos doente");
    const lista = await listarEscala(c.dono, min(-100), min(1000));
    expect(lista[0]).toMatchObject({ tecnicoId: c.diego.usuarioId, substituiuId: c.marcos.usuarioId, motivoTroca: "Marcos doente" });
  });
});
