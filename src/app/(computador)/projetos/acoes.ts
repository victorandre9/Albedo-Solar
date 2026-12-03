"use server";

import { redirect } from "next/navigation";
import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { avancarEtapa, criarProjeto, definirResponsavel, mudarStatusProjeto } from "@/servicos/projetos";
import { abrirProcesso } from "@/servicos/orgaos";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoProjeto(_: EstadoAcao, f: FormData) {
  let id = "";
  const r = await executar(
    async (ctx) => {
      const v = texto(f, "valor");
      id = (await criarProjeto(ctx, {
        clienteId: texto(f, "clienteId") ?? "", linhaId: texto(f, "linhaId") ?? "", titulo: textoCru(f, "titulo") ?? "",
        valorCentavos: v ? lerReais(v) : 0, responsavelId: texto(f, "responsavelId"), previsaoEntrega: data(texto(f, "previsaoEntrega")),
      })).id;
    },
    { revalidar: ["/projetos"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/projetos/${id}`);
}

export async function acaoProjeto(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "avancar") return avancarEtapa(ctx, id, { observacao: textoCru(f, "observacao") });
      if (acao === "status") return mudarStatusProjeto(ctx, id, (texto(f, "status") ?? "") as "ATIVO");
      if (acao === "responsavel") return definirResponsavel(ctx, id, texto(f, "responsavelId") ?? null, data(texto(f, "previsaoEntrega")) ?? null);
      if (acao === "processo") return void (await abrirProcesso(ctx, { projetoId: id, orgao: (texto(f, "orgao") ?? "") as "CEMIG", tipo: textoCru(f, "tipo") ?? "", protocolo: textoCru(f, "protocolo") }));
    },
    { revalidar: ["/projetos", `/projetos/${id}`, "/orgaos"], ok: "Salvo.", dados: f },
  );
}
