import { dbDaEmpresa } from "@/lib/db";
import type { Contexto } from "./contexto";
import { ErroDominio } from "./erros";

export const TAMANHO_MAXIMO = 600 * 1024;

const ASSINATURAS: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47],
  "image/webp": [0x52, 0x49, 0x46, 0x46],
};

const ESCRITORIO = ["DONO", "ATENDENTE", "ENGENHEIRO", "GESTOR_COMERCIAL", "FINANCEIRO"];

/** Guarda imagem pequena (foto comprimida no aparelho, assinatura). Confere o tipo pelos bytes. */
export async function salvarArquivo(ctx: Contexto, { tipo, dados }: { tipo: string; dados: Buffer }) {
  const magia = ASSINATURAS[tipo];
  if (!magia) throw new ErroDominio("INVALIDO", "Envie uma imagem (JPEG, PNG ou WebP).");
  if (!magia.every((b, i) => dados[i] === b)) throw new ErroDominio("INVALIDO", "Arquivo não é uma imagem válida.");
  if (tipo === "image/webp" && dados.subarray(8, 12).toString("ascii") !== "WEBP") throw new ErroDominio("INVALIDO", "Arquivo não é uma imagem válida.");
  if (dados.length > TAMANHO_MAXIMO) throw new ErroDominio("INVALIDO", "Imagem grande demais (máximo 600 KB).");
  return dbDaEmpresa(ctx.empresaId).arquivo.create({
    data: { empresaId: ctx.empresaId, tipo, tamanho: dados.length, dados: new Uint8Array(dados), criadoPorId: ctx.usuarioId },
    select: { id: true, tipo: true, tamanho: true },
  });
}

/**
 * Lê o arquivo. Escritório vê os da empresa; os demais só os que enviaram ou das OS que são deles.
 */
export async function lerArquivo(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const a = await db.arquivo.findFirst({ where: { id }, select: { tipo: true, dados: true, criadoPorId: true } });
  if (!a) return null;
  if (!ctx.perfis.some((p) => ESCRITORIO.includes(p)) && a.criadoPorId !== ctx.usuarioId) {
    const minhaOS = await db.ordemServico.findFirst({
      where: { tecnicoId: ctx.usuarioId, OR: [{ assinaturaId: id }, { fotos: { some: { arquivoId: id } } }] },
      select: { id: true },
    });
    if (!minhaOS) return null;
  }
  return { tipo: a.tipo, dados: Buffer.from(a.dados) };
}

/** Arquivo enviado por este usuário (só ele pode ligá-lo a uma OS). */
export async function arquivoDaEmpresa(ctx: Contexto, id: string) {
  return Boolean(await dbDaEmpresa(ctx.empresaId).arquivo.findFirst({ where: { id, criadoPorId: ctx.usuarioId }, select: { id: true } }));
}
