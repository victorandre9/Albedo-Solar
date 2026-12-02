import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { filtroCarteira } from "./carteira";
import { ErroDominio, naoEncontrado, validar } from "./erros";

/** Linhas que têm funil de projeto. */
export const LINHAS_FUNIL = ["ENERGIA_SOLAR", "PROJETO_ELETRICO", "PADRAO_CEMIG", "CARREGADOR_VEICULAR"] as const;

const VENDEM = ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ENGENHEIRO"] as const;

async function filtroNegocios(ctx: Contexto): Promise<Prisma.NegocioWhereInput> {
  if (temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "ENGENHEIRO", "FINANCEIRO")) return {};
  return { OR: [{ vendedorId: ctx.usuarioId }, { cliente: await filtroCarteira(ctx) }] };
}

const novo = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  linhaId: z.string().min(1, "Escolha a linha."),
  titulo: z.string().trim().min(2, "Informe o título.").max(120),
  valorCentavos: z.number().int().min(0).max(2_147_483_647).optional(),
  previsaoFechamento: z.date().optional(),
});

export async function criarNegocio(ctx: Contexto, entrada: z.input<typeof novo>) {
  exigirPerfil(ctx, ...VENDEM);
  const d = validar(novo, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { AND: [{ id: d.clienteId }, await filtroCarteira(ctx)] }, select: { id: true } }))) throw naoEncontrado("Cliente");
  const linha = await db.linhaServico.findFirst({ where: { id: d.linhaId, ativa: true }, include: { etapas: { orderBy: { ordem: "asc" }, take: 1 } } });
  if (!linha || !(LINHAS_FUNIL as readonly string[]).includes(linha.tipo)) throw new ErroDominio("INVALIDO", "Esta linha não tem funil de projeto.");
  return db.negocio.create({ data: { ...d, empresaId: ctx.empresaId, vendedorId: ctx.usuarioId, etapaId: linha.etapas[0]?.id } });
}

async function seu(ctx: Contexto, id: string) {
  const n = await dbDaEmpresa(ctx.empresaId).negocio.findFirst({ where: { AND: [{ id }, await filtroNegocios(ctx)] } });
  if (!n) throw naoEncontrado("Negócio");
  return n;
}

export async function moverNegocio(ctx: Contexto, id: string, etapaId: string) {
  const n = await seu(ctx, id);
  if (n.status !== "ABERTO") throw new ErroDominio("INVALIDO", "Negócio encerrado.");
  const etapa = await dbDaEmpresa(ctx.empresaId).etapaLinha.findFirst({ where: { id: etapaId, linhaId: n.linhaId } });
  if (!etapa) throw new ErroDominio("INVALIDO", "Etapa não pertence a esta linha.");
  await prisma.negocio.update({ where: { id }, data: { etapaId } });
}

const encerramento = z.discriminatedUnion("status", [
  z.object({ status: z.literal("GANHO") }),
  z.object({ status: z.literal("PERDIDO"), motivo: z.string().trim().min(2, "Informe o motivo da perda.").max(200) }),
]);

export async function encerrarNegocio(ctx: Contexto, id: string, entrada: { status: "GANHO" | "PERDIDO"; motivo?: string }) {
  const n = await seu(ctx, id);
  if (n.status !== "ABERTO") throw new ErroDominio("INVALIDO", "Negócio já encerrado.");
  const d = validar(encerramento, entrada);
  await prisma.negocio.update({ where: { id }, data: { status: d.status, motivoPerda: d.status === "PERDIDO" ? d.motivo : null } });
}

export async function funil(ctx: Contexto, linhaId: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const linha = await db.linhaServico.findFirst({ where: { id: linhaId }, include: { etapas: { orderBy: { ordem: "asc" } } } });
  if (!linha) throw naoEncontrado("Linha");
  const negocios = await db.negocio.findMany({
    where: { AND: [{ linhaId, status: "ABERTO" }, await filtroNegocios(ctx)] },
    include: { cliente: { select: { id: true, nome: true } }, vendedor: { select: { nome: true } } },
    orderBy: { atualizadoEm: "desc" },
  });
  return {
    linha: { id: linha.id, nome: linha.nome, tipo: linha.tipo },
    etapas: linha.etapas.map((e) => {
      const daEtapa = negocios.filter((n) => n.etapaId === e.id);
      return { id: e.id, nome: e.nome, negocios: daEtapa, valorCentavos: daEtapa.reduce((t, n) => t + n.valorCentavos, 0) };
    }),
  };
}

export async function obterNegocio(ctx: Contexto, id: string) {
  const n = await dbDaEmpresa(ctx.empresaId).negocio.findFirst({
    where: { AND: [{ id }, await filtroNegocios(ctx)] },
    include: { cliente: { select: { id: true, nome: true } }, linha: { include: { etapas: { orderBy: { ordem: "asc" } } } }, vendedor: { select: { nome: true } }, orcamentos: { select: { id: true, numero: true, status: true, titulo: true } } },
  });
  if (!n) throw naoEncontrado("Negócio");
  return n;
}
