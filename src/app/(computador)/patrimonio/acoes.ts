"use server";

import { redirect } from "next/navigation";
import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { cadastrarBem, decidirBaixa, manutencaoBem, solicitarBaixa, transferirBem } from "@/servicos/patrimonio";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoBem(_: EstadoAcao, f: FormData) {
  let id = "";
  const r = await executar(
    async (ctx) => {
      const valor = texto(f, "valor");
      id = (await cadastrarBem(ctx, {
        nome: textoCru(f, "nome") ?? "",
        categoria: textoCru(f, "categoria"),
        local: textoCru(f, "local"),
        responsavelId: texto(f, "responsavelId"),
        valorAquisicaoCentavos: valor ? lerReais(valor) : undefined,
        dataAquisicao: data(texto(f, "dataAquisicao")),
      })).id;
    },
    { revalidar: ["/patrimonio"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/patrimonio/${id}`);
}

export async function acaoBem(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "transferir") return transferirBem(ctx, id, { responsavelId: texto(f, "responsavelId") ?? null, local: textoCru(f, "local"), detalhe: textoCru(f, "detalhe") });
      if (acao === "manutencao") { const v = texto(f, "valor"); return manutencaoBem(ctx, id, { detalhe: textoCru(f, "detalhe") ?? "", valorCentavos: v ? lerReais(v) : undefined }); }
      if (acao === "baixa") return solicitarBaixa(ctx, id, { motivo: (texto(f, "motivo") ?? "") as "PERDA", detalhe: textoCru(f, "detalhe") ?? "" });
      if (acao === "aprovar" || acao === "recusar") return decidirBaixa(ctx, id, acao === "aprovar");
    },
    { revalidar: ["/patrimonio", `/patrimonio/${id}`], ok: "Salvo.", dados: f },
  );
}
