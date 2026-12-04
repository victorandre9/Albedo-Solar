"use server";

import { redirect } from "next/navigation";
import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import {
  aprovarInterno, cancelarOrcamento, criarOrcamento, enviarOrcamento, recusarInterno, registrarRetorno,
} from "@/servicos/orcamentos";
import { criarNegocio, encerrarNegocio, moverNegocio } from "@/servicos/negocios";

const NIVEIS = ["BASICA", "RECOMENDADA", "COMPLETA"] as const;

/** Lê as 3 colunas do formulário: itens do catálogo (item + qtd) e avulsos (descrição + preço + qtd). */
function lerOpcoes(f: FormData) {
  return NIVEIS.map((nivel) => {
    const p = `op.${nivel}.`;
    const ids = f.getAll(`${p}item`).map(String);
    const qtds = f.getAll(`${p}qtd`).map(String);
    const doCatalogo = ids
      .map((itemCatalogoId, i) => ({ itemCatalogoId, quantidade: Number((qtds[i] || "1").replace(",", ".")) }))
      .filter((i) => i.itemCatalogoId);
    const descs = f.getAll(`${p}avulsoDesc`).map(String);
    const precos = f.getAll(`${p}avulsoPreco`).map(String);
    const qa = f.getAll(`${p}avulsoQtd`).map(String);
    const avulsos = descs
      .map((descricao, i) => ({ descricao: descricao.trim(), precoUnitCentavos: lerReais(precos[i] || ""), quantidade: Number((qa[i] || "1").replace(",", ".")) }))
      .filter((i) => i.descricao);
    const kwp = texto(f, `${p}kwp`);
    return { nivel, nome: textoCru(f, `${p}nome`)?.trim() || nivel, descricao: texto(f, `${p}descricao`), potenciaKwp: kwp ? Number(kwp.replace(",", ".")) : undefined, itens: [...doCatalogo, ...avulsos] };
  }).filter((o) => o.itens.length > 0);
}

export async function novoOrcamento(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let id = "";
  const r = await executar(
    async (ctx) => {
      id = (
        await criarOrcamento(ctx, {
          clienteId: texto(f, "clienteId") ?? "",
          imovelId: texto(f, "imovelId"),
          linhaId: texto(f, "linhaId"),
          negocioId: texto(f, "negocioId"),
          titulo: textoCru(f, "titulo") ?? "",
          observacoes: texto(f, "observacoes"),
          validadeDias: numero(f, "validadeDias"),
          opcoes: lerOpcoes(f),
        })
      ).id;
    },
    { revalidar: ["/comercial/orcamentos"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/comercial/orcamentos/${id}`);
}

export async function acaoOrcamento(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "enviar") return enviarOrcamento(ctx, id);
      if (acao === "aprovar")
        return aprovarInterno(ctx, id, { opcaoId: texto(f, "opcaoId") ?? "", nome: textoCru(f, "nome") ?? "", via: (texto(f, "via") ?? "ASSINATURA") as "ASSINATURA" });
      if (acao === "recusar") return recusarInterno(ctx, id, textoCru(f, "motivo") ?? "");
      if (acao === "cancelar") return cancelarOrcamento(ctx, id, textoCru(f, "motivo") ?? "");
      if (acao === "retorno") {
        const data = texto(f, "proximoContatoEm");
        return registrarRetorno(ctx, id, { proximoContatoEm: data ? new Date(`${data}T09:00:00-03:00`) : (undefined as unknown as Date), nota: texto(f, "nota") });
      }
    },
    { revalidar: [`/comercial/orcamentos/${id}`, "/comercial/orcamentos", "/comercial"], ok: "Feito.", dados: f },
  );
}

export async function novoNegocio(_: EstadoAcao, f: FormData) {
  const linhaId = texto(f, "linhaId") ?? "";
  return executar(
    (ctx) => criarNegocio(ctx, { clienteId: texto(f, "clienteId") ?? "", linhaId, titulo: textoCru(f, "titulo") ?? "", valorCentavos: texto(f, "valor") ? lerReais(texto(f, "valor")!) : undefined }),
    { revalidar: ["/comercial/funil"], ok: "Negócio criado.", dados: f },
  );
}

export async function acaoNegocio(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "mover") return moverNegocio(ctx, id, texto(f, "etapaId") ?? "");
      if (acao === "ganhar") return encerrarNegocio(ctx, id, { status: "GANHO" });
      if (acao === "perder") return encerrarNegocio(ctx, id, { status: "PERDIDO", motivo: textoCru(f, "motivo") ?? "" });
    },
    { revalidar: ["/comercial/funil"], ok: "Atualizado." },
  );
}
