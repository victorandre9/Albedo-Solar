"use server";

import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { cancelarLancamento, lancar, marcarPago } from "@/servicos/financeiro";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoLancamento(_: EstadoAcao, f: FormData) {
  return executar(
    async (ctx) => {
      const v = texto(f, "valor");
      const [tipo, categoria] = (texto(f, "categoria") ?? "|").split("|");
      await lancar(ctx, {
        tipo: tipo as "DESPESA", categoria: categoria ?? "", descricao: textoCru(f, "descricao") ?? "",
        valorCentavos: v ? lerReais(v) : 0, competencia: data(texto(f, "competencia")) ?? new Date(Number.NaN), vencimento: data(texto(f, "vencimento")),
        pagoEm: data(texto(f, "pagoEm")), linhaId: texto(f, "linhaId"), referencia: textoCru(f, "referencia") || undefined,
      });
    },
    { revalidar: ["/financeiro", "/painel"], ok: "Lançado.", dados: f },
  );
}

export async function acaoLancamento(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar(
    (ctx) => (texto(f, "acao") === "cancelar" ? cancelarLancamento(ctx, id) : marcarPago(ctx, id)),
    { revalidar: ["/financeiro", "/painel"], ok: "Feito." },
  );
}
