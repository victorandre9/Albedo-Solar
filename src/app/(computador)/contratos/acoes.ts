"use server";

import { redirect } from "next/navigation";
import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { podeAcessarModulo } from "@/lib/permissoes";
import { ErroDominio } from "@/servicos/erros";
import { criarContrato, gerarOsDevidas, mudarStatusContrato } from "@/servicos/contratos";

const data = (d?: string) => (d ? new Date(`${d}T09:00:00-03:00`) : undefined);

export async function novoContrato(_: EstadoAcao, f: FormData) {
  let id = "";
  const r = await executar(
    async (ctx) => {
      const v = texto(f, "valor");
      id = (await criarContrato(ctx, {
        clienteId: texto(f, "clienteId") ?? "", linhaId: texto(f, "linhaId"), titulo: textoCru(f, "titulo") ?? "", escopo: textoCru(f, "escopo") ?? "",
        valorMensalCentavos: v ? lerReais(v) : 0, intervaloMeses: numero(f, "intervaloMeses") ?? 1, duracaoVisitaMin: numero(f, "duracaoVisitaMin"),
        tecnicoId: texto(f, "tecnicoId"), inicio: data(texto(f, "inicio")) ?? new Date(Number.NaN), fim: data(texto(f, "fim")), primeiraVisita: data(texto(f, "primeiraVisita")),
      })).id;
    },
    { revalidar: ["/contratos"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/contratos/${id}`);
}

export async function acaoContrato(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar(
    (ctx) => mudarStatusContrato(ctx, id, { status: (texto(f, "status") ?? "") as "ATIVO", motivo: textoCru(f, "motivo") }),
    { revalidar: ["/contratos", `/contratos/${id}`], ok: "Contrato atualizado.", dados: f },
  );
}

export async function gerarAgora() {
  let n = 0;
  const r = await executar(async (ctx) => {
    if (!podeAcessarModulo(ctx.perfis, "contratos")) throw new ErroDominio("PROIBIDO", "Sem acesso a contratos.");
    n = await gerarOsDevidas(ctx);
  }, { revalidar: ["/contratos", "/ordens-de-servico"] });
  return r.erro ? r : { ...r, ok: n ? `${n} OS criada(s).` : "Nenhuma visita prevista para o período." };
}
