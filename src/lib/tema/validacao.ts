import { z } from "zod";
import type { TemaBase } from "./tema";

const hex = z.string().regex(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i, "Cor inválida");
const caminhoMarca = z
  .string()
  .max(200)
  .regex(/^\/marcas\/[a-z0-9-]+\/[a-z0-9._-]+$/i, "Arquivo de marca deve ficar em /marcas/<empresa>/")
  .refine((s) => !s.includes(".."), "Caminho inválido");

const CORES = [
  "primaria", "primariaTexto", "primariaSuave", "destaque", "destaqueTexto", "destaqueSuave",
  "secundaria", "secundariaTexto", "secundariaSuave", "perigo", "perigoSuave",
  "fundo", "superficie", "texto", "textoSuave", "borda", "bordaForte",
] as const;

const cores = z.strictObject(Object.fromEntries(CORES.map((c) => [c, hex])) as Record<(typeof CORES)[number], typeof hex>);
const gradientes = z.strictObject({
  acao: z.array(hex).min(2).max(4),
  marca: z.array(hex).min(2).max(4),
  destaque: z.array(hex).min(2).max(4),
  primariaSuave: z.array(hex).min(2).max(4),
  destaqueSuave: z.array(hex).min(2).max(4),
  sol: z.array(hex).min(2).max(4).optional(),
});

const esquema = z.strictObject({
  empresa: z.string().min(1).max(120),
  marca: z.strictObject({
    nome: z.string().min(1).max(60),
    partes: z.tuple([z.string().max(40), z.string().max(40)]),
    sigla: z.string().min(1).max(4),
    logo: caminhoMarca,
    icones: z.array(z.strictObject({ tamanho: z.number().int().min(16).max(1024), src: caminhoMarca })).min(1).max(6),
    favicon: caminhoMarca,
    iconeApple: caminhoMarca,
  }),
  cores,
  gradientes,
  estilo: z.enum(["classico", "moderno"]).optional(),
  moderno: z.strictObject({ cores, gradientes }).optional(),
});

/** Valida o tema guardado no banco: só chaves conhecidas, cores hex e arquivos em /marcas/. */
export function lerTemaBase(json: unknown): TemaBase {
  return esquema.parse(json) as TemaBase;
}
