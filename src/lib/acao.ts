import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ErroDominio } from "@/servicos/erros";
import type { Contexto } from "@/servicos/contexto";
import { valoresDe, type ValoresFormulario } from "./formdata";

export { lista, numero, simNao, texto, textoCru } from "./formdata";
import { obterContexto } from "./sessao";

export type EstadoAcao = {
  erro?: string;
  campos?: Record<string, string>;
  ok?: string;
  quando?: number;
  /** Valores enviados (sem senhas), para o formulário não apagar o que a pessoa digitou quando dá erro. */
  valores?: ValoresFormulario;
};

/**
 * Executa um serviço a partir de uma Server Action: pega o contexto da sessão,
 * converte ErroDominio em mensagem para o formulário e revalida as telas.
 */
export async function executar(
  fn: (ctx: Contexto) => Promise<unknown>,
  opcoes: { revalidar?: string[]; ok?: string; dados?: FormData } = {},
): Promise<EstadoAcao> {
  const ctx = await obterContexto();
  try {
    await fn(ctx);
  } catch (e) {
    unstable_rethrow(e);
    const valores = opcoes.dados ? valoresDe(opcoes.dados) : undefined;
    if (e instanceof ErroDominio) return { erro: e.message, campos: e.campos, quando: Date.now(), valores };
    console.error(e);
    return { erro: "Não foi possível salvar. Tente novamente.", quando: Date.now(), valores };
  }
  for (const caminho of opcoes.revalidar ?? []) revalidatePath(caminho);
  return { ok: opcoes.ok ?? "Salvo.", quando: Date.now() };
}

