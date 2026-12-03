export type CodigoErro = "PROIBIDO" | "NAO_ENCONTRADO" | "INVALIDO" | "CONFLITO";

/** Erro de regra de negócio, com mensagem em português para mostrar ao usuário. */
export class ErroDominio extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly campos?: Record<string, string>,
  ) {
    super(mensagem);
    this.name = "ErroDominio";
  }
}

export const proibido = (msg = "Você não tem permissão para esta ação.") => new ErroDominio("PROIBIDO", msg);
export const naoEncontrado = (o = "Registro") => new ErroDominio("NAO_ENCONTRADO", `${o} não encontrado.`);
export const conflito = (msg: string) => new ErroDominio("CONFLITO", msg);

import { z, type ZodType } from "zod";

// Mensagens padrão do zod em português.
z.config(z.locales.pt());

/** Valida com zod e converte falha em ErroDominio INVALIDO com mensagens por campo. */
export function validar<T>(esquema: ZodType<T>, dados: unknown): T {
  const r = esquema.safeParse(dados);
  if (r.success) return r.data;
  const campos: Record<string, string> = {};
  for (const issue of r.error.issues) campos[issue.path.join(".") || "_"] ??= issue.message;
  throw new ErroDominio("INVALIDO", Object.values(campos)[0] ?? "Dados inválidos.", campos);
}

/** Código de erro de unicidade do Prisma. */
export function ehViolacaoUnica(e: unknown): boolean {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}
