import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { criarOrcamento } from "./orcamentos";
import { desempenhoVendedor, painelComercial } from "./desempenho";
import type { Contexto } from "./contexto";

const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00");

describe("kWp vendido", () => {
  beforeEach(limparBanco);

  it("guarda a potência da opção e soma a da opção aprovada no mês, por vendedor e na empresa", async () => {
    const r = await provisionarEmpresa({ nome: "Empresa K", slug: "kk", dono: { nome: "Dono", email: "dono@kk.exemplo", senha: "senha-de-teste-123" } });
    const dono: Contexto = { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" };
    const u = await criarUsuario(dono, { nome: "Carlos", email: "carlos@kk.exemplo", senha: "senha-de-teste-123", perfis: ["VENDEDOR_EXTERNO"] });
    const vend: Contexto = { ...dono, usuarioId: u.id, perfis: ["VENDEDOR_EXTERNO"], nome: "Carlos" };
    const cliente = await prisma.cliente.create({ data: { empresaId: dono.empresaId, nome: "Cliente Exemplo", tipo: "PF", origem: "INDICACAO", donoId: u.id } });
    const item = (preco: number) => ({ descricao: "Sistema solar", quantidade: 1, precoUnitCentavos: preco });

    await expect(criarOrcamento(vend, { clienteId: cliente.id, titulo: "Solar exemplo", opcoes: [{ nivel: "RECOMENDADA", nome: "X", potenciaKwp: -1, itens: [item(1000)] }] })).rejects.toMatchObject({ codigo: "INVALIDO" });

    const criar = async (kwpBas: number, kwpRec: number) => {
      const o = await criarOrcamento(vend, { clienteId: cliente.id, titulo: "Solar exemplo", opcoes: [
        { nivel: "BASICA", nome: "Básica", potenciaKwp: kwpBas, itens: [item(1_500_000)] },
        { nivel: "RECOMENDADA", nome: "Recomendada", potenciaKwp: kwpRec, itens: [item(2_000_000)] },
      ] });
      const rec = await prisma.opcaoOrcamento.findFirstOrThrow({ where: { orcamentoId: o.id, nivel: "RECOMENDADA" } });
      expect(rec.potenciaKwp).toBe(kwpRec);
      return { o, rec };
    };
    const a = await criar(4.1, 5.5);
    const b = await criar(3, 7.25);
    await prisma.orcamento.update({ where: { id: a.o.id }, data: { status: "APROVADO", aprovadoEm: br("2026-12-05"), opcaoAprovadaId: a.rec.id } });
    await prisma.orcamento.update({ where: { id: b.o.id }, data: { status: "APROVADO", aprovadoEm: br("2026-11-20"), opcaoAprovadaId: b.rec.id } }); // outro mês

    expect((await desempenhoVendedor(vend, "2026-12", u.id, AGORA)).kwpVendidos).toBe(5.5);
    expect((await painelComercial(dono, "2026-12", AGORA)).saude.kwpVendidos).toBe(5.5);
    expect((await painelComercial(dono, "2026-11", AGORA)).saude.kwpVendidos).toBe(7.25);
  });
});
