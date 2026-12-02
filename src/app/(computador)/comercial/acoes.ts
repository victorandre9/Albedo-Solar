"use server";

import { redirect } from "next/navigation";
import { executar, lista, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { atenderLead, converterLead, criarLead, passarLead, perderLead } from "@/servicos/leads";
import { configurarVendedor, definirApoios, definirCarteiraCliente, definirDistribuicao } from "@/servicos/carteira";

const R = ["/comercial", "/comercial/leads"];

export async function novoLead(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      criarLead(ctx, {
        nome: textoCru(f, "nome") ?? "",
        origem: texto(f, "origem") as "WHATSAPP",
        telefone: texto(f, "telefone"),
        whatsapp: texto(f, "whatsapp"),
        linhaId: texto(f, "linhaId"),
        bairro: texto(f, "bairro"),
        mensagem: texto(f, "mensagem"),
      }),
    { revalidar: R, ok: "Lead registrado e distribuído.", dados: f },
  );
}

export async function acaoLead(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  let clienteId = "";
  const r = await executar(
    async (ctx) => {
      if (acao === "atender") return atenderLead(ctx, id);
      if (acao === "passar") return passarLead(ctx, id, texto(f, "paraId"));
      if (acao === "perder") return perderLead(ctx, id, textoCru(f, "motivo") ?? "");
      if (acao === "converter") {
        const dono = textoCru(f, "donoId");
        clienteId = (await converterLead(ctx, id, { donoId: dono === undefined ? undefined : dono || null })).id;
      }
    },
    { revalidar: [...R, `/comercial/leads/${id}`], ok: "Feito.", dados: f },
  );
  if (!r.erro && clienteId) redirect(`/clientes/${clienteId}`);
  return r;
}

export async function salvarDistribuicao(_: EstadoAcao, f: FormData) {
  return executar((ctx) => definirDistribuicao(ctx, texto(f, "modo") as "RODIZIO"), { revalidar: ["/comercial/equipe"] });
}

export async function salvarVendedor(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar(
    async (ctx) => {
      await configurarVendedor(ctx, id, {
        bairros: (textoCru(f, "bairros") ?? "").split(/[,\n]/).map((b) => b.trim()).filter(Boolean),
        linhasVenda: lista(f, "linhasVenda") as "RESIDENCIAL"[],
        recebeLeads: simNao(f, "recebeLeads") ?? true,
      });
      if (f.has("apoiaExternos")) await definirApoios(ctx, id, lista(f, "apoiaExternos"));
    },
    { revalidar: ["/comercial/equipe"], dados: f },
  );
}

export async function salvarCarteira(_: EstadoAcao, f: FormData) {
  const clienteId = texto(f, "clienteId") ?? "";
  // Selects vazios mantêm o alinhamento com os percentuais; só depois filtramos.
  const usuarios = f.getAll("apoioId").map(String);
  const percentuais = f.getAll("apoioPercentual").map(String);
  const apoios = usuarios
    .map((usuarioId, i) => ({ usuarioId, percentual: percentuais[i] ? Number(percentuais[i]) : null }))
    .filter((a) => a.usuarioId);
  return executar((ctx) => definirCarteiraCliente(ctx, clienteId, { donoId: texto(f, "donoId") ?? null, apoios }), {
    revalidar: [`/clientes/${clienteId}`],
    dados: f,
  });
}
