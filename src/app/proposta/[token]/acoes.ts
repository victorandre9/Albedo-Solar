"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { EstadoAcao } from "@/lib/acao";
import { ErroDominio } from "@/servicos/erros";
import { aprovarPorLink, recusarPorLink } from "@/servicos/orcamentos";
import { ipDe, limitar } from "@/lib/auth/limite";

/** Ações públicas (sem login): protegidas pelo token aleatório e por limite de tentativas por IP. */
export async function respostaProposta(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  const token = String(f.get("token") ?? "");
  const ip = ipDe(await headers());
  const porIp = await limitar(`proposta-ip:${ip}`, 20);
  const porToken = await limitar(`proposta-token:${token.slice(0, 16)}`, 15);
  if (!porIp || !porToken) return { erro: "Muitas tentativas. Tente novamente em alguns minutos." };
  try {
    if (f.get("acao") === "recusar") await recusarPorLink(token, String(f.get("motivo") ?? ""));
    else await aprovarPorLink(token, { opcaoId: String(f.get("opcaoId") ?? ""), nome: String(f.get("nome") ?? "") });
  } catch (e) {
    if (e instanceof ErroDominio) return { erro: e.message, campos: e.campos, quando: Date.now() };
    throw e;
  }
  revalidatePath(`/proposta/${token}`);
  return { ok: f.get("acao") === "recusar" ? "Resposta registrada. Obrigado." : "Proposta aprovada! A equipe vai entrar em contato.", quando: Date.now() };
}
