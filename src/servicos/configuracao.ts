import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirDono, type Contexto } from "./contexto";
import { naoEncontrado, validar } from "./erros";
import { PRAZOS_PADRAO } from "@/lib/catalogo";
import { ESTILOS, TEMA_GREENSOL, criarTema, type Estilo, type TemaBase } from "@/lib/tema/tema";
import { lerTemaBase } from "@/lib/tema/validacao";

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
  validar(z.boolean({ error: "Informe se a linha fica ativa." }), ativa);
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
  // Atualiza por posição (mantém os ids, que outras tabelas vão referenciar), cria as novas e apaga as que sobraram.
  await prisma.$transaction(async (tx) => {
    const atuais = await tx.etapaLinha.findMany({ where: { linhaId, empresaId: ctx.empresaId }, orderBy: { ordem: "asc" } });
    for (const [ordem, nome] of lista.entries()) {
      const existente = atuais[ordem];
      if (existente) await tx.etapaLinha.update({ where: { id: existente.id }, data: { nome, ordem } });
      else await tx.etapaLinha.create({ data: { nome, ordem, linhaId, empresaId: ctx.empresaId } });
    }
    const sobra = atuais.slice(lista.length).map((e) => e.id);
    if (sobra.length) await tx.etapaLinha.deleteMany({ where: { id: { in: sobra }, empresaId: ctx.empresaId } });
  });
}

/** Lista os prazos da empresa; chaves novas do catálogo entram com o valor padrão (empresa criada antes delas). */
export async function listarPrazos(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const existentes = new Set((await db.prazo.findMany({ select: { chave: true } })).map((p) => p.chave));
  const faltam = PRAZOS_PADRAO.filter((p) => !existentes.has(p.chave));
  if (faltam.length) await prisma.prazo.createMany({ data: faltam.map((p) => ({ ...p, empresaId: ctx.empresaId })), skipDuplicates: true });
  return db.prazo.findMany({ orderBy: { chave: "asc" } });
}

const DIAS_POR_UNIDADE = { MINUTOS: 1 / 1440, HORAS: 1 / 24, DIAS: 1, MESES: 30, ANOS: 365 } as const;

/** Prazo em dias: o valor da empresa ou, se ela ainda não tem a chave, o padrão do catálogo. */
export async function diasDoPrazo(empresaId: string, chave: string): Promise<number> {
  const p = (await dbDaEmpresa(empresaId).prazo.findFirst({ where: { chave }, select: { valor: true, unidade: true } })) ?? PRAZOS_PADRAO.find((x) => x.chave === chave);
  if (!p) throw new Error(`Prazo sem padrão no catálogo: ${chave}`);
  return p.valor * DIAS_POR_UNIDADE[p.unidade];
}

/** Valor de um prazo pela chave, para uso interno das regras. */
export async function prazo(empresaId: string, chave: string) {
  return dbDaEmpresa(empresaId).prazo.findFirst({ where: { chave } });
}

export async function atualizarPrazo(ctx: Contexto, id: string, valor: number) {
  exigirDono(ctx);
  const v = validar(z.number({ error: "Informe um número." }).int("Use número inteiro.").min(0, "Valor não pode ser negativo.").max(10000), valor);
  const r = await dbDaEmpresa(ctx.empresaId).prazo.updateMany({ where: { id }, data: { valor: v } });
  if (r.count === 0) throw naoEncontrado("Prazo");
}

const minutos = (min: number, max: number) =>
  z.number({ error: "Informe um número." }).int("Use minutos inteiros.").min(min, `Mínimo ${min} minutos.`).max(max, `Máximo ${max} minutos.`);

const configEmpresa = z.object({
  modoCarteira: z.enum(["SEPARADAS", "EXTERNO_DONO_INTERNO_APOIA", "COMPARTILHADA"], { error: "Escolha o modo de carteira." }),
  minutosRespostaLead: minutos(1, 1440),
  minutosPromessaPlantao: minutos(5, 600),
  toleranciaRitmoPct: z.number({ error: "Informe a tolerância." }).int().min(0, "Mínimo 0.").max(50, "Máximo 50.").optional(),
  metaChegadaNoPrazoPct: z.number({ error: "Informe a meta." }).int().min(50, "Mínimo 50%.").max(100, "Máximo 100%.").optional(),
  minutosMetaDespacho: minutos(1, 120).optional(),
  toleranciaAtrasoMin: z.number({ error: "Informe a tolerância." }).int().min(0, "Mínimo 0.").max(120, "Máximo 120.").optional(),
});

export async function atualizarConfigEmpresa(ctx: Contexto, entrada: z.input<typeof configEmpresa>) {
  exigirDono(ctx);
  const d = validar(configEmpresa, entrada);
  return prisma.empresa.update({ where: { id: ctx.empresaId }, data: d });
}

/**
 * Visual padrão da empresa (clássico ou moderno). Só muda o campo `estilo` do tema guardado;
 * marca e cores ficam como estão. Empresa sem tema guardado parte do tema padrão.
 */
export async function definirEstiloEmpresa(ctx: Contexto, estilo: Estilo) {
  exigirDono(ctx);
  const valido = validar(z.enum(ESTILOS as [Estilo, ...Estilo[]], { message: "Visual inválido." }), estilo);
  const atual = await prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresaId }, select: { tema: true } });
  let base: TemaBase = TEMA_GREENSOL.base;
  if (atual.tema) {
    try {
      base = lerTemaBase(atual.tema);
    } catch {
      // Tema guardado inválido já cai no padrão na tela; aqui também.
    }
  }
  const novo: TemaBase = { ...base, estilo: valido };
  criarTema(novo);
  await prisma.empresa.update({ where: { id: ctx.empresaId }, data: { tema: novo as object } });
  return valido;
}
