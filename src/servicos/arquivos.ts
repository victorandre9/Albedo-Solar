import { dbDaEmpresa } from "@/lib/db";
import type { Contexto } from "./contexto";
import { ErroDominio } from "./erros";

export const TAMANHO_MAXIMO = 600 * 1024;

const ASSINATURAS: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
};

/** Guarda imagem pequena (foto comprimida no aparelho, assinatura). Confere o tipo pelos bytes. */
export async function salvarArquivo(ctx: Contexto, { tipo, dados }: { tipo: string; dados: Buffer }) {
  const magia = ASSINATURAS[tipo];
  if (!magia) throw new ErroDominio("INVALIDO", "Envie uma imagem (JPEG, PNG ou WebP).");
  if (!magia.every((b, i) => dados[i] === b)) throw new ErroDominio("INVALIDO", "Arquivo não é uma imagem válida.");
  if (dados.length > TAMANHO_MAXIMO) throw new ErroDominio("INVALIDO", "Imagem grande demais (máximo 600 KB).");
  return dbDaEmpresa(ctx.empresaId).arquivo.create({
    data: { empresaId: ctx.empresaId, tipo, tamanho: dados.length, dados: new Uint8Array(dados), criadoPorId: ctx.usuarioId },
    select: { id: true, tipo: true, tamanho: true },
  });
}

export async function lerArquivo(ctx: Contexto, id: string) {
  const a = await dbDaEmpresa(ctx.empresaId).arquivo.findFirst({ where: { id }, select: { tipo: true, dados: true } });
  return a ? { tipo: a.tipo, dados: Buffer.from(a.dados) } : null;
}

/** Arquivo pertence à empresa? (antes de ligar a uma OS) */
export async function arquivoDaEmpresa(ctx: Contexto, id: string) {
  return Boolean(await dbDaEmpresa(ctx.empresaId).arquivo.findFirst({ where: { id }, select: { id: true } }));
}
