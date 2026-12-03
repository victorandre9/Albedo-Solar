"use server";

import { redirect } from "next/navigation";
import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { abrirRetorno, cancelarOS, criarOS, reagendarOS } from "@/servicos/ordens";

const data = (d?: string, h?: string) => (d ? new Date(`${d}T${h ?? "08:00"}:00-03:00`) : undefined);

export async function novaOS(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let id = "";
  const r = await executar(
    async (ctx) => {
      id = (
        await criarOS(ctx, {
          tipo: (texto(f, "tipo") ?? "INSTALACAO") as "INSTALACAO",
          titulo: textoCru(f, "titulo") ?? "",
          descricao: texto(f, "descricao"),
          clienteId: texto(f, "clienteId") ?? "",
          imovelId: texto(f, "imovelId"),
          linhaId: texto(f, "linhaId"),
          tecnicoId: texto(f, "tecnicoId"),
          agendadaPara: data(texto(f, "dia"), texto(f, "hora")),
          duracaoMin: numero(f, "duracaoMin"),
          orcamentoId: texto(f, "orcamentoId"),
          projetoId: texto(f, "projetoId"),
        })
      ).id;
    },
    { revalidar: ["/ordens-de-servico"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/ordens-de-servico/${id}`);
}

export async function acaoOS(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  let novoId = "";
  const r = await executar(
    async (ctx) => {
      if (acao === "reagendar") return reagendarOS(ctx, id, { tecnicoId: texto(f, "tecnicoId") ?? null, agendadaPara: data(texto(f, "dia"), texto(f, "hora")) ?? null });
      if (acao === "cancelar") return cancelarOS(ctx, id, textoCru(f, "motivo") ?? "");
      if (acao === "retorno") novoId = (await abrirRetorno(ctx, id, { motivo: textoCru(f, "motivo") ?? "", agendadaPara: data(texto(f, "dia"), texto(f, "hora")) })).id;
    },
    { revalidar: ["/ordens-de-servico", `/ordens-de-servico/${id}`], ok: "Feito.", dados: f },
  );
  if (!r.erro && novoId) redirect(`/ordens-de-servico/${novoId}`);
  return r;
}
