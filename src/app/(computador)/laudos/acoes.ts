"use server";

import { redirect } from "next/navigation";
import { executar, lista, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { podeAcessarModulo } from "@/lib/permissoes";
import { cancelarLaudo, criarLaudo, emitirLaudo, gerarRenovacao, salvarInspecao, type TipoLaudo } from "@/servicos/laudos";
import { baixarArt, registrarArt } from "@/servicos/arts";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoLaudo(_: EstadoAcao, f: FormData) {
  let id = "";
  const r = await executar(
    async (ctx) => {
      const v = texto(f, "valor");
      id = (await criarLaudo(ctx, {
        clienteId: texto(f, "clienteId") ?? "", tipo: (texto(f, "tipo") ?? "") as TipoLaudo, titulo: textoCru(f, "titulo"),
        dataInspecao: data(texto(f, "dataInspecao")) ?? new Date(NaN), valorCentavos: v ? lerReais(v) : undefined, renovacaoDeId: texto(f, "renovacaoDeId"),
      })).id;
    },
    { revalidar: ["/laudos"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/laudos/${id}`);
}

export async function inspecao(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const emitir = texto(f, "emitir") === "sim";
  return executar(
    async (ctx) => {
      const checklist = lista(f, "itens").map((itemId) => ({ itemId, resultado: (texto(f, `r.${itemId}`) ?? "NA") as "OK", obs: textoCru(f, `o.${itemId}`) }));
      const medicoes = [0, 1, 2, 3, 4, 5]
        .map((i) => ({ descricao: textoCru(f, `m${i}.d`) ?? "", valor: textoCru(f, `m${i}.v`) ?? "", unidade: textoCru(f, `m${i}.u`), instrumentoId: texto(f, `m${i}.i`) }))
        .filter((m) => m.descricao || m.valor);
      await salvarInspecao(ctx, id, {
        checklist, medicoes,
        conclusao: (texto(f, "conclusao") || undefined) as "CONFORME" | undefined,
        parecer: textoCru(f, "parecer"), recomendacoes: textoCru(f, "recomendacoes"),
      });
      if (emitir) await emitirLaudo(ctx, id);
    },
    { revalidar: ["/laudos", `/laudos/${id}`], ok: emitir ? "Laudo emitido." : "Rascunho salvo.", dados: f },
  );
}

export async function acaoLaudo(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  let orcId = "";
  let veComercial = false;
  const r = await executar(
    async (ctx) => {
      if (acao === "cancelar") return cancelarLaudo(ctx, id);
      if (acao === "renovar") {
        orcId = (await gerarRenovacao(ctx, id)).id;
        veComercial = podeAcessarModulo(ctx.perfis, "comercial");
      }
    },
    { revalidar: ["/laudos", `/laudos/${id}`, "/laudos/vencimentos"], ok: acao === "renovar" ? "Proposta de renovação criada (rascunho no Comercial)." : "Feito.", dados: f },
  );
  if (r.erro || !orcId || !veComercial) return r;
  redirect(`/comercial/orcamentos/${orcId}`);
}

export async function novaArt(_: EstadoAcao, f: FormData) {
  return executar(
    async (ctx) => {
      const v = texto(f, "taxa");
      await registrarArt(ctx, {
        numero: textoCru(f, "numero") ?? "", tipo: (texto(f, "tipo") ?? "OBRA_SERVICO") as "OBRA_SERVICO", descricao: textoCru(f, "descricao") ?? "",
        clienteId: texto(f, "clienteId"), projetoId: texto(f, "projetoId"), laudoId: texto(f, "laudoId"),
        registradaEm: data(texto(f, "registradaEm")) ?? new Date(NaN), valorTaxaCentavos: v ? lerReais(v) : undefined,
      });
    },
    { revalidar: ["/laudos/art", "/laudos"], ok: "ART registrada.", dados: f },
  );
}

export async function baixa(_: EstadoAcao, f: FormData) {
  return executar((ctx) => baixarArt(ctx, texto(f, "id") ?? ""), { revalidar: ["/laudos/art"], ok: "ART baixada." });
}

