"use server";

import { redirect } from "next/navigation";
import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { PERGUNTAS_TRIAGEM } from "@/lib/plantao";
import { abrirChamado, cancelarChamado, definirPlantao, despachar, trocarPlantao } from "@/servicos/chamados";

export async function novoChamado(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let id = "";
  const triagem = Object.fromEntries(PERGUNTAS_TRIAGEM.map((p) => [p.chave, f.get(`t.${p.chave}`) === "sim"]));
  const r = await executar(
    async (ctx) => {
      id = (
        await abrirChamado(ctx, {
          clienteId: texto(f, "clienteId"),
          imovelId: texto(f, "imovelId"),
          nomeContato: textoCru(f, "nomeContato") ?? "",
          telefone: textoCru(f, "telefone") ?? "",
          endereco: texto(f, "endereco"),
          bairro: texto(f, "bairro"),
          sintoma: textoCru(f, "sintoma") ?? "",
          triagem,
        })
      ).id;
    },
    { revalidar: ["/atendimento"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/atendimento/${id}`);
}

export async function acaoChamado(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "despachar") return despachar(ctx, id, texto(f, "tecnicoId") ?? "");
      if (acao === "cancelar") return cancelarChamado(ctx, id, textoCru(f, "motivo") ?? "");
    },
    { revalidar: ["/atendimento", `/atendimento/${id}`], ok: acao === "despachar" ? "Técnico avisado." : "Chamado cancelado." },
  );
}

const quando = (d?: string, h?: string) => (d && h ? new Date(`${d}T${h}:00-03:00`) : (undefined as unknown as Date));

export async function novoPlantao(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      definirPlantao(ctx, {
        tecnicoId: texto(f, "tecnicoId") ?? "",
        inicio: quando(texto(f, "diaInicio"), texto(f, "horaInicio")),
        fim: quando(texto(f, "diaFim"), texto(f, "horaFim")),
        observacao: texto(f, "observacao"),
      }),
    { revalidar: ["/atendimento/escala"], ok: "Plantão incluído.", dados: f },
  );
}

export async function trocaPlantao(_: EstadoAcao, f: FormData) {
  return executar((ctx) => trocarPlantao(ctx, texto(f, "id") ?? "", texto(f, "tecnicoId") ?? "", textoCru(f, "motivo") ?? ""), {
    revalidar: ["/atendimento/escala"],
    ok: "Troca registrada.",
  });
}
