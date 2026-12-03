"use server";

import { executar, numero, texto, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { copiarMetasDoMesAnterior, definirMetas } from "@/servicos/desempenho";
import { definirMeta, pagarComissoes, registrarMarco, removerRegra, salvarRegraComissao } from "@/servicos/comissoes";

export async function salvarMeta(_: EstadoAcao, f: FormData) {
  return executar((ctx) => definirMeta(ctx, texto(f, "vendedorId") ?? "", texto(f, "mes") ?? "", lerReais(texto(f, "valor") ?? "")), {
    revalidar: ["/comercial/metas"],
    dados: f,
  });
}

/** Todas as metas do mês de um vendedor. Campo vazio mantém; zero remove. */
export async function salvarMetas(_: EstadoAcao, f: FormData) {
  const reais = texto(f, "FATURAMENTO");
  return executar(
    (ctx) =>
      definirMetas(ctx, texto(f, "mes") ?? "", texto(f, "vendedorId") ?? "", {
        FATURAMENTO: reais === undefined ? undefined : lerReais(reais),
        VISITAS: numero(f, "VISITAS"),
        PROPOSTAS: numero(f, "PROPOSTAS"),
        CONTRATOS: numero(f, "CONTRATOS"),
        AGENDAMENTOS: numero(f, "AGENDAMENTOS"),
      }),
    { revalidar: ["/comercial/metas", "/comercial/desempenho", "/vendedor/comissao"], ok: "Metas salvas.", dados: f },
  );
}

export async function copiarMetas(_: EstadoAcao, f: FormData) {
  let n = 0;
  const r = await executar(async (ctx) => {
    n = await copiarMetasDoMesAnterior(ctx, texto(f, "mes") ?? "");
  }, { revalidar: ["/comercial/metas", "/comercial/desempenho", "/vendedor/comissao"] });
  if (r.erro) return r;
  return { ...r, ok: n > 0 ? `${n} meta(s) copiada(s) do mês anterior.` : "Nenhuma meta nova para copiar." };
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
