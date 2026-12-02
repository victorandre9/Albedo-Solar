import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ErroDominio } from "@/servicos/erros";
import type { Contexto } from "@/servicos/contexto";
import { obterContexto } from "./sessao";

export type EstadoAcao = { erro?: string; campos?: Record<string, string>; ok?: string; quando?: number };

/**
 * Executa um serviço a partir de uma Server Action: pega o contexto da sessão,
 * converte ErroDominio em mensagem para o formulário e revalida as telas.
 */
export async function executar(
  fn: (ctx: Contexto) => Promise<unknown>,
  opcoes: { revalidar?: string[]; ok?: string } = {},
): Promise<EstadoAcao> {
  const ctx = await obterContexto();
  try {
    await fn(ctx);
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErroDominio) return { erro: e.message, campos: e.campos, quando: Date.now() };
    console.error(e);
    return { erro: "Não foi possível salvar. Tente de novo.", quando: Date.now() };
  }
  for (const caminho of opcoes.revalidar ?? []) revalidatePath(caminho);
  return { ok: opcoes.ok ?? "Salvo.", quando: Date.now() };
}

/** Lê campos de FormData como texto (vazio vira undefined). */
export function texto(f: FormData, nome: string): string | undefined {
  const v = f.get(nome);
  return typeof v === "string" && v.trim() !== "" ? v : undefined;
}

export function numero(f: FormData, nome: string): number | undefined {
  const v = texto(f, nome);
  if (v === undefined) return undefined;
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function lista(f: FormData, nome: string): string[] {
  return f.getAll(nome).filter((v): v is string => typeof v === "string" && v !== "");
}
