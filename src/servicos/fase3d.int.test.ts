import { hojeIso } from "@/lib/datas";
import { beforeEach, describe, expect, it } from "vitest";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarCliente } from "./clientes";
import { definirCarteiraCliente } from "./carteira";
import { agendarVisita, visitasDoDia, fazerCheckin, concluirVisita, relatorioVisitas, novoNegocioRapido } from "./visitas";
import type { Contexto } from "./contexto";

const SENHA = "senha-de-teste-123";
// Data futura relativa: agendar no passado é recusado, então a data fixa quebrava o teste com o tempo.
const dia = hojeIso(new Date(Date.now() + 2 * 86_400_000));
const as = (h: string) => new Date(`${dia}T${h}:00-03:00`);

async function cenario() {
  const r = await provisionarEmpresa({ nome: "Empresa V", slug: "vv", dono: { nome: "Dono", email: "dono@vv.exemplo", senha: SENHA } });
  const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
  const mk = async (nome: string) => {
    const u = await criarUsuario(dono, { nome, email: `${nome.toLowerCase()}@vv.exemplo`, senha: SENHA, perfis: ["VENDEDOR_EXTERNO"] });
    return { ...dono, usuarioId: u.id, perfis: ["VENDEDOR_EXTERNO"], nome } as Contexto;
  };
  const carlos = await mk("Carlos");
  const rafa = await mk("Rafa");
  const cli = await criarCliente(dono, { nome: "Mercado Bom", tipo: "PJ", imovel: { logradouro: "Rua A", numero: "1", bairro: "Funcionários", cidade: "Belo Horizonte", uf: "MG" } });
  await definirCarteiraCliente(dono, cli.id, { donoId: carlos.usuarioId });
  return { dono, carlos, rafa, cli };
}

describe("visitas do vendedor externo", () => {
  beforeEach(limparBanco);

  it("agenda na própria carteira, lista o dia em ordem e gera rota", async () => {
    const c = await cenario();
    await agendarVisita(c.carlos, { clienteId: c.cli.id, agendadaPara: as("14:00"), objetivo: "Proposta solar" });
    await agendarVisita(c.carlos, { clienteId: c.cli.id, agendadaPara: as("08:30"), objetivo: "Visita técnica" });
    const h = await visitasDoDia(c.carlos, dia);
    expect(h.visitas.map((v) => v.objetivo)).toEqual(["Visita técnica", "Proposta solar"]);
    expect(h.rota).toContain("google.com/maps");
    await expect(agendarVisita(c.rafa, { clienteId: c.cli.id, agendadaPara: as("10:00"), objetivo: "Xx" })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    expect((await visitasDoDia(c.rafa, dia)).visitas).toHaveLength(0);
  });

  it("check-in com GPS, conclusão com resultado e tempo no cliente", async () => {
    const c = await cenario();
    const v = await agendarVisita(c.carlos, { clienteId: c.cli.id, agendadaPara: as("08:30"), objetivo: "Visita" });
    await fazerCheckin(c.carlos, v.id, { lat: -19.93, lng: -43.93, precisao: 12 }, as("08:34"));
    await expect(fazerCheckin(c.carlos, v.id, { lat: 0, lng: 0 }, as("08:40"))).rejects.toMatchObject({ codigo: "INVALIDO" });
    await expect(fazerCheckin(c.rafa, v.id, { lat: 0, lng: 0 })).rejects.toMatchObject({ codigo: "NAO_ENCONTRADO" });
    await expect(concluirVisita(c.carlos, v.id, ""), "resultado obrigatório").rejects.toMatchObject({ codigo: "INVALIDO" });
    await concluirVisita(c.carlos, v.id, "Pediu proposta com bateria", as("09:20"));
    const rel = await relatorioVisitas(c.dono, dia);
    expect(rel[0]).toMatchObject({ nome: "Carlos", feitas: 1, agendadas: 1, minutosEmCliente: 46 });
    await expect(relatorioVisitas(c.carlos, dia)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });

  it("coordenadas inválidas são recusadas", async () => {
    const c = await cenario();
    const v = await agendarVisita(c.carlos, { clienteId: c.cli.id, agendadaPara: as("08:30"), objetivo: "Visita" });
    await expect(fazerCheckin(c.carlos, v.id, { lat: 200, lng: 0 })).rejects.toMatchObject({ codigo: "INVALIDO" });
  });

  it("novo negócio rápido cria cliente na carteira do vendedor e lead em atendimento", async () => {
    const c = await cenario();
    const r = await novoNegocioRapido(c.carlos, { nome: "Padaria Nova", whatsapp: "31 98888-1111", bairro: "Sion", mensagem: "Conta de R$ 900" });
    expect(r.cliente).toMatchObject({ nome: "Padaria Nova", donoId: c.carlos.usuarioId, whatsapp: "31988881111" });
    expect(r.lead).toMatchObject({ status: "CONVERTIDO", responsavelId: c.carlos.usuarioId });
  });
});
