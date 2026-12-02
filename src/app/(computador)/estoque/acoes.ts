"use server";

import { redirect } from "next/navigation";
import { executar, numero, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { atualizarItem, criarItem, definirComposicao } from "@/servicos/catalogo";
import { ajustarEstoque, definirMinimo, entradaEstoque, transferir } from "@/servicos/estoque";

function reais(f: FormData, nome: string) {
  const v = texto(f, nome);
  return v === undefined ? undefined : lerReais(v);
}
const nulo = (v: number | undefined) => (v === undefined ? null : v);

function lerItem(f: FormData) {
  return {
    nome: textoCru(f, "nome") ?? "",
    codigo: textoCru(f, "codigo"),
    descricao: textoCru(f, "descricao"),
    linhaId: textoCru(f, "linhaId"),
    unidade: texto(f, "unidade"),
    precoCentavos: reais(f, "preco") ?? NaN,
    custoCentavos: reais(f, "custo") ?? 0,
    tempoPadraoMin: nulo(numero(f, "tempoPadraoMin")),
    garantiaDias: nulo(numero(f, "garantiaDias")),
  };
}

export async function novoItem(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let id = "";
  const r = await executar(
    async (ctx) => {
      id = (await criarItem(ctx, { ...lerItem(f), tipo: texto(f, "tipo") === "PRODUTO" ? "PRODUTO" : "SERVICO" })).id;
    },
    { revalidar: ["/estoque"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/estoque/${id}`);
}

export async function salvarItem(_: EstadoAcao, f: FormData) {
  return executar((ctx) => atualizarItem(ctx, texto(f, "id") ?? "", { ...lerItem(f), ativo: simNao(f, "ativo") }), {
    revalidar: ["/estoque"],
    dados: f,
  });
}

export async function salvarComposicao(_: EstadoAcao, f: FormData) {
  const ids = f.getAll("materialId").map(String);
  const qtds = f.getAll("quantidade").map((q) => Number(String(q).replace(",", ".")));
  const lista = ids.map((materialId, i) => ({ materialId, quantidade: qtds[i] })).filter((m) => m.materialId);
  return executar((ctx) => definirComposicao(ctx, texto(f, "id") ?? "", lista), { revalidar: ["/estoque"], ok: "Materiais salvos." });
}


export async function movimentoEstoque(_: EstadoAcao, f: FormData) {
  const acao = texto(f, "acao");
  const itemId = texto(f, "itemId") ?? "";
  const quantidade = numero(f, "quantidade") ?? NaN;
  return executar(
    async (ctx) => {
      if (acao === "entrada") return entradaEstoque(ctx, { itemId, quantidade, localId: texto(f, "localId"), custoUnitCentavos: texto(f, "custo") ? lerReais(texto(f, "custo")!) : undefined, notaReferencia: texto(f, "nota") });
      if (acao === "transferir") return transferir(ctx, { itemId, quantidade, origemId: texto(f, "origemId") ?? "", destinoId: texto(f, "destinoId") ?? "" });
      if (acao === "ajustar") return ajustarEstoque(ctx, { itemId, quantidade, localId: texto(f, "localId") ?? "", motivo: textoCru(f, "motivo") ?? "" });
      if (acao === "minimo") return definirMinimo(ctx, { itemId, localId: texto(f, "localId") ?? "", minimo: quantidade });
    },
    { revalidar: ["/estoque/saldos"], ok: "Estoque atualizado.", dados: f },
  );
}
