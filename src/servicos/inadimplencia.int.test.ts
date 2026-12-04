import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { limparBanco } from "@/test/banco";
import { provisionarEmpresa } from "./empresa";
import { criarUsuario } from "./usuarios";
import { inadimplencia } from "./financeiro";
import type { Contexto } from "./contexto";

const br = (d: string, h = "09:00") => new Date(`${d}T${h}:00-03:00`);
const AGORA = br("2026-12-15", "12:00");

async function empresa(slug: string) {
  const r = await provisionarEmpresa({ nome: `Empresa ${slug}`, slug, dono: { nome: "Dono", email: `dono@${slug}.exemplo`, senha: "senha-de-teste-123" } });
  return { empresaId: r.empresa.id, usuarioId: r.dono.id, perfis: ["DONO"], nome: "Dono" } as Contexto;
}

describe("inadimplência por faixa de atraso", () => {
  beforeEach(limparBanco);

  it("separa a receber vencido em faixas e por cliente; ignora pago, cancelado, despesa e outra empresa", async () => {
    const ctx = await empresa("ia");
    const outra = await empresa("ib");
    const cli = (nome: string) => prisma.cliente.create({ data: { empresaId: ctx.empresaId, nome, tipo: "PF", origem: "INDICACAO" } });
    const [ana, bia] = [await cli("Ana (exemplo)"), await cli("Bia (exemplo)")];
    const conta = (c: Contexto, valor: number, venc: string, extra: Record<string, unknown> = {}) =>
      prisma.lancamento.create({ data: { empresaId: c.empresaId, tipo: "RECEITA", categoria: "Serviço", descricao: "Conta exemplo", valorCentavos: valor, competencia: br(venc), vencimento: br(venc), criadoPorId: c.usuarioId, ...extra } });
    await conta(ctx, 10_000, "2026-12-10", { clienteId: ana.id }); // 5 dias
    await conta(ctx, 20_000, "2026-11-01", { clienteId: ana.id }); // 44 dias
    await conta(ctx, 30_000, "2026-09-20", { clienteId: bia.id }); // 86 dias
    await conta(ctx, 40_000, "2026-06-01"); // > 90, sem cliente
    await conta(ctx, 99_000, "2026-12-01", { pagoEm: br("2026-12-02") });
    await conta(ctx, 99_000, "2026-12-01", { canceladoEm: br("2026-12-02") });
    await conta(ctx, 99_000, "2026-12-01", { tipo: "DESPESA" });
    await conta(ctx, 99_000, "2026-12-20"); // ainda não venceu
    await conta(outra, 99_000, "2026-12-01");

    const r = await inadimplencia(ctx, AGORA);
    expect(r.totalCentavos).toBe(100_000);
    expect(r.faixas.map((f) => [f.chave, f.quantidade, f.valorCentavos])).toEqual([["1-30", 1, 10_000], ["31-60", 1, 20_000], ["61-90", 1, 30_000], ["90+", 1, 40_000]]);
    expect(r.porCliente[0]).toMatchObject({ nome: "Sem cliente", valorCentavos: 40_000 });
    expect(r.porCliente.find((c) => c.nome === "Ana (exemplo)")).toMatchObject({ valorCentavos: 30_000, quantidade: 2, maiorAtrasoDias: 44 });
    expect(r.itens[0].diasAtraso).toBeGreaterThan(90);
  });

  it("só o financeiro (ou dono) vê", async () => {
    const ctx = await empresa("ic");
    const u = await criarUsuario(ctx, { nome: "Tec", email: "tec@ic.exemplo", senha: "senha-de-teste-123", perfis: ["TECNICO"] });
    await expect(inadimplencia({ ...ctx, usuarioId: u.id, perfis: ["TECNICO"] }, AGORA)).rejects.toMatchObject({ codigo: "PROIBIDO" });
  });
});
