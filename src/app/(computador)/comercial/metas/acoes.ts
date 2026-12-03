"use server";

import { executar, numero, texto, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { definirMeta, pagarComissoes, registrarMarco, removerRegra, salvarRegraComissao } from "@/servicos/comissoes";

export async function salvarMeta(_: EstadoAcao, f: FormData) {
  return executar((ctx) => definirMeta(ctx, texto(f, "vendedorId") ?? "", texto(f, "mes") ?? "", lerReais(texto(f, "valor") ?? "")), {
    revalidar: ["/comercial/metas"],
    dados: f,
  });
}

export async function salvarRegra(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      salvarRegraComissao(ctx, {
        tipoVendedor: (texto(f, "tipoVendedor") ?? "EXTERNO") as "EXTERNO",
        linhaId: texto(f, "linhaId") ?? null,
        percentual: numero(f, "percentual") ?? NaN,
        percContrato: numero(f, "percContrato") ?? 0,
        percPagamento: numero(f, "percPagamento") ?? 0,
        percConclusao: numero(f, "percConclusao") ?? 0,
      }),
    { revalidar: ["/comercial/metas"], ok: "Regra salva.", dados: f },
  );
}

export async function apagarRegra(_: EstadoAcao, f: FormData) {
  return executar((ctx) => removerRegra(ctx, texto(f, "id") ?? ""), { revalidar: ["/comercial/metas"], ok: "Regra removida." });
}

export async function pagar(_: EstadoAcao, f: FormData) {
  let valor = 0;
  const r = await executar(async (ctx) => {
    valor = await pagarComissoes(ctx, texto(f, "vendedorId") ?? "");
  }, { revalidar: ["/comercial/metas"] });
  if (r.erro) return r;
  return { ...r, ok: valor > 0 ? `Pago: R$ ${(valor / 100).toFixed(2).replace(".", ",")}.` : "Não há valores a pagar (saldo zero ou negativo)." };
}

export async function marcoVenda(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar((ctx) => registrarMarco(ctx, id, texto(f, "marco") === "CONCLUSAO" ? "CONCLUSAO" : "PAGAMENTO"), {
    revalidar: [`/comercial/orcamentos/${id}`, "/comercial/metas"],
    ok: "Marco registrado; comissão liberada.",
  });
}
