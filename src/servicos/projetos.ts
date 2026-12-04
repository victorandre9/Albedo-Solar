import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { diasDoPrazo } from "./configuracao";

const GEREM = ["ENGENHEIRO", "GESTOR_COMERCIAL"] as const;

type Tx = Prisma.TransactionClient;

async function criarInterno(tx: Tx, empresaId: string, d: { clienteId: string; imovelId?: string | null; linhaId: string; titulo: string; valorCentavos: number; responsavelId?: string | null; orcamentoId?: string; previsaoEntrega?: Date }, agora: Date) {
  const etapas = await tx.etapaLinha.findMany({ where: { empresaId, linhaId: d.linhaId }, orderBy: { ordem: "asc" } });
  // Sem etapas não há obra a acompanhar: a criação manual avisa; a automática (aprovação) só pula.
  if (etapas.length === 0) return null;
  const { proximoNumeroProjeto } = await tx.empresa.update({ where: { id: empresaId }, data: { proximoNumeroProjeto: { increment: 1 } }, select: { proximoNumeroProjeto: true } });
  return tx.projeto.create({
    data: {
      ...d, empresaId, numero: proximoNumeroProjeto - 1,
      etapas: { create: etapas.map((e, i) => ({ empresaId, nome: e.nome, ordem: i, iniciadaEm: i === 0 ? agora : null })) },
    },
  });
}

const novo = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  linhaId: z.string().min(1, "Escolha a linha."),
  titulo: z.string().trim().min(3, "Dê um nome à obra.").max(120),
  valorCentavos: z.number().int().min(0).max(2_000_000_000),
  responsavelId: z.string().min(1).optional(),
  previsaoEntrega: z.date().optional(),
});

export async function criarProjeto(ctx: Contexto, e: z.input<typeof novo>, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(novo, e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  if (!(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  if (d.responsavelId && !(await db.usuario.findFirst({ where: { id: d.responsavelId, ativo: true }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Responsável inválido.");
  const p = await prisma.$transaction((tx) => criarInterno(tx, ctx.empresaId, d, agora));
  if (!p) throw new ErroDominio("INVALIDO", "Esta linha não tem etapas. Configure em Configurações › Linhas.");
  return p;
}

/** Chamado na aprovação do orçamento: se a linha trabalha por projeto, abre a obra (uma vez só). */
export async function projetoDoOrcamento(tx: Tx, orcamentoId: string, agora: Date) {
  const o = await tx.orcamento.findUniqueOrThrow({ where: { id: orcamentoId }, include: { linha: true, opcoes: { include: { itens: true } } } });
  if (!o.linha || !o.linha.fluxos.includes("PROJETO")) return null;
  const existe = await tx.projeto.findUnique({ where: { orcamentoId } });
  if (existe) return existe;
  const opcao = o.opcoes.find((x) => x.id === o.opcaoAprovadaId);
  return criarInterno(tx, o.empresaId, {
    clienteId: o.clienteId, imovelId: o.imovelId, linhaId: o.linha.id, titulo: o.titulo.slice(0, 120), orcamentoId,
    valorCentavos: opcao ? totaisOpcao(opcao.itens).totalCentavos : 0,
  }, agora);
}

export async function obterProjeto(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const p = await db.projeto.findFirst({ where: { id }, include: { etapas: { orderBy: { ordem: "asc" } } } });
  if (!p) throw naoEncontrado("Projeto");
  const [cliente, linha, responsavel, processos, ordens] = await Promise.all([
    db.cliente.findFirst({ where: { id: p.clienteId }, select: { id: true, nome: true } }),
    db.linhaServico.findFirst({ where: { id: p.linhaId }, select: { nome: true, tipo: true } }),
    p.responsavelId ? db.usuario.findFirst({ where: { id: p.responsavelId }, select: { nome: true } }) : null,
    db.processoOrgao.findMany({ where: { projetoId: id }, orderBy: { abertoEm: "desc" } }),
    db.ordemServico.findMany({ where: { projetoId: id }, orderBy: { criadaEm: "desc" }, select: { id: true, numero: true, titulo: true, status: true, agendadaPara: true } }),
  ]);
  const atual = p.status === "ATIVO" || p.status === "PAUSADO" ? p.etapas.find((e) => !e.concluidaEm) ?? null : null;
  return { ...p, cliente, linha, responsavel: responsavel?.nome ?? null, processos, ordens, atual };
}

export async function avancarEtapa(ctx: Contexto, id: string, e: { observacao?: string }, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(z.object({ observacao: z.string().trim().max(300).optional() }), e);
  const p = await obterProjeto(ctx, id);
  if (p.status !== "ATIVO" || !p.atual) throw new ErroDominio("INVALIDO", "Obra não está em andamento.");
  const proxima = p.etapas.find((x) => x.ordem === p.atual!.ordem + 1);
  await prisma.$transaction(async (tx) => {
    // Guarda: só conclui se ninguém avançou junto.
    const r = await tx.etapaProjeto.updateMany({ where: { id: p.atual!.id, empresaId: ctx.empresaId, concluidaEm: null }, data: { concluidaEm: agora, observacao: d.observacao } });
    if (r.count === 0) throw new ErroDominio("CONFLITO", "A etapa já foi avançada. Atualize a tela.");
    // Obra pausada ou cancelada ao mesmo tempo: desfaz.
    const ok = await tx.projeto.updateMany({ where: { id, empresaId: ctx.empresaId, status: "ATIVO" }, data: proxima ? {} : { status: "CONCLUIDO", concluidoEm: agora } });
    if (ok.count === 0) throw new ErroDominio("CONFLITO", "A obra mudou de situação. Atualize a tela.");
    if (proxima) await tx.etapaProjeto.updateMany({ where: { id: proxima.id, empresaId: ctx.empresaId }, data: { iniciadaEm: agora } });
  });
}

export async function mudarStatusProjeto(ctx: Contexto, id: string, status: "ATIVO" | "PAUSADO" | "CANCELADO") {
  exigirPerfil(ctx, ...GEREM);
  const v = validar(z.enum(["ATIVO", "PAUSADO", "CANCELADO"]), status);
  const r = await dbDaEmpresa(ctx.empresaId).projeto.updateMany({ where: { id, status: { in: ["ATIVO", "PAUSADO"] } }, data: { status: v } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Obra já encerrada.");
}

export async function definirResponsavel(ctx: Contexto, id: string, responsavelId: string | null, previsaoEntrega?: Date | null) {
  exigirPerfil(ctx, ...GEREM);
  const db = dbDaEmpresa(ctx.empresaId);
  if (responsavelId && !(await db.usuario.findFirst({ where: { id: responsavelId, ativo: true }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Responsável inválido.");
  const r = await db.projeto.updateMany({ where: { id }, data: { responsavelId, ...(previsaoEntrega !== undefined ? { previsaoEntrega } : {}) } });
  if (r.count === 0) throw naoEncontrado("Projeto");
}

export async function listarProjetos(ctx: Contexto, f: { status?: "ATIVO" | "PAUSADO" | "CONCLUIDO" | "CANCELADO" } = {}, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.projeto.findMany({
    where: f.status ? { status: f.status } : { status: { in: ["ATIVO", "PAUSADO"] } },
    include: { etapas: { orderBy: { ordem: "asc" }, select: { nome: true, ordem: true, iniciadaEm: true, concluidaEm: true } } },
    orderBy: { numero: "desc" },
    take: 200,
  });
  const [clientes, linhas, abertos, diasParado] = await Promise.all([
    db.cliente.findMany({ where: { id: { in: [...new Set(lista.map((p) => p.clienteId))] } }, select: { id: true, nome: true } }),
    db.linhaServico.findMany({ select: { id: true, nome: true } }),
    db.processoOrgao.groupBy({ by: ["projetoId"], where: { projetoId: { in: lista.map((p) => p.id) }, status: { in: ["ABERTO", "EM_ANALISE", "EXIGENCIA"] } }, _count: true }),
    diasDoPrazo(ctx.empresaId, "projeto.parado"),
  ]);
  return lista.map((p) => {
    const atual = p.etapas.find((e) => !e.concluidaEm);
    return {
      ...p,
      cliente: clientes.find((c) => c.id === p.clienteId)?.nome ?? "—",
      linha: linhas.find((l) => l.id === p.linhaId)?.nome ?? "—",
      etapaAtual: p.status === "CONCLUIDO" ? "Concluída" : atual?.nome ?? "—",
      progresso: p.etapas.length ? p.etapas.filter((e) => e.concluidaEm).length / p.etapas.length : 0,
      diasNaEtapa: atual?.iniciadaEm ? Math.floor((agora.getTime() - atual.iniciadaEm.getTime()) / 86_400_000) : null,
      parada: Boolean(atual?.iniciadaEm && agora.getTime() - atual.iniciadaEm.getTime() > diasParado * 86_400_000),
      processosAbertos: abertos.find((a) => a.projetoId === p.id)?._count ?? 0,
    };
  });
}
