import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirDono, type Contexto } from "./contexto";
import { naoEncontrado, validar } from "./erros";

export async function obterEmpresa(ctx: Contexto) {
  return prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId } });
}

export async function listarLinhas(ctx: Contexto, opcoes: { soAtivas?: boolean } = {}) {
  return dbDaEmpresa(ctx.empresaId).linhaServico.findMany({
    where: opcoes.soAtivas ? { ativa: true } : undefined,
    include: { etapas: { orderBy: { ordem: "asc" } } },
    orderBy: { ordem: "asc" },
  });
}

export async function alternarLinha(ctx: Contexto, linhaId: string, ativa: boolean) {
  exigirDono(ctx);
  const r = await dbDaEmpresa(ctx.empresaId).linhaServico.updateMany({ where: { id: linhaId }, data: { ativa } });
  if (r.count === 0) throw naoEncontrado("Linha de serviço");
}

const etapas = z.array(z.string().trim().min(1, "Etapa sem nome.").max(60)).min(1, "Mantenha pelo menos uma etapa.").max(20);

/** Substitui as etapas de uma linha (ordem = ordem da lista). */
export async function salvarEtapas(ctx: Contexto, linhaId: string, nomes: string[]) {
  exigirDono(ctx);
  const lista = validar(etapas, nomes);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.linhaServico.findFirst({ where: { id: linhaId }, select: { id: true } }))) throw naoEncontrado("Linha de serviço");
  await prisma.$transaction([
    prisma.etapaLinha.deleteMany({ where: { linhaId, empresaId: ctx.empresaId } }),
    prisma.etapaLinha.createMany({ data: lista.map((nome, ordem) => ({ nome, ordem, linhaId, empresaId: ctx.empresaId })) }),
  ]);
}

export async function listarPrazos(ctx: Contexto) {
  return dbDaEmpresa(ctx.empresaId).prazo.findMany({ orderBy: { chave: "asc" } });
}

/** Valor de um prazo pela chave, para uso interno das regras. */
export async function prazo(empresaId: string, chave: string) {
  return dbDaEmpresa(empresaId).prazo.findFirst({ where: { chave } });
}

export async function atualizarPrazo(ctx: Contexto, id: string, valor: number) {
  exigirDono(ctx);
  const v = validar(z.number().int("Use número inteiro.").min(0, "Valor não pode ser negativo.").max(10000), valor);
  const r = await dbDaEmpresa(ctx.empresaId).prazo.updateMany({ where: { id }, data: { valor: v } });
  if (r.count === 0) throw naoEncontrado("Prazo");
}

const configEmpresa = z.object({
  modoCarteira: z.enum(["SEPARADAS", "EXTERNO_DONO_INTERNO_APOIA", "COMPARTILHADA"]),
  minutosRespostaLead: z.number().int().min(1, "Mínimo 1 minuto.").max(1440),
  minutosPromessaPlantao: z.number().int().min(5, "Mínimo 5 minutos.").max(600),
});

export async function atualizarConfigEmpresa(ctx: Contexto, entrada: z.input<typeof configEmpresa>) {
  exigirDono(ctx);
  const d = validar(configEmpresa, entrada);
  return prisma.empresa.update({ where: { id: ctx.empresaId }, data: d });
}
