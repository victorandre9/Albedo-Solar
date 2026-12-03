"use server";

import { redirect } from "next/navigation";
import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { abrirProcesso, mudarStatusProcesso } from "@/servicos/orgaos";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoProcesso(_: EstadoAcao, f: FormData) {
  let id = "";
  const r = await executar(
    async (ctx) => { id = (await abrirProcesso(ctx, { clienteId: texto(f, "clienteId"), orgao: (texto(f, "orgao") ?? "") as "CEMIG", tipo: textoCru(f, "tipo") ?? "", protocolo: textoCru(f, "protocolo") })).id; },
    { revalidar: ["/orgaos"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/orgaos/${id}`);
}

export async function mudarProcesso(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar(
    (ctx) => mudarStatusProcesso(ctx, id, { status: (texto(f, "status") ?? "") as "EM_ANALISE", detalhe: textoCru(f, "detalhe") ?? "", protocolo: textoCru(f, "protocolo"), parecerValidoAte: data(texto(f, "parecerValidoAte")) }),
    { revalidar: ["/orgaos", `/orgaos/${id}`, "/projetos"], ok: "Atualizado.", dados: f },
  );
}
