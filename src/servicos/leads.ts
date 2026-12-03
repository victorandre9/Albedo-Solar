import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { normalizar } from "@/lib/texto";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { filtroCarteira } from "./carteira";
import { temPerfil } from "@/lib/permissoes";

const CRIAM = ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ATENDENTE"] as const;
const GESTAO = ["DONO", "GESTOR_COMERCIAL"] as const;

const novoLead = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  telefone: z.string().trim().max(30).optional(),
  whatsapp: z.string().trim().max(30).optional(),
  origem: z.enum(["WHATSAPP", "TELEFONE", "GOOGLE", "PAGINA_BAIRRO", "INDICACAO", "INSTAGRAM", "SITE", "OUTRO"], { error: "Informe a origem do lead." }),
  linhaId: z.string().min(1).optional(),
  bairro: z.string().trim().max(60).optional(),
  mensagem: z.string().trim().max(2000).optional(),
});

type Candidato = { id: string; bairros: string[]; linhasVenda: string[] };

async function candidatos(empresaId: string, excluir?: string | null): Promise<Candidato[]> {
  return prisma.usuario.findMany({
    where: {
      empresaId,
      ativo: true,
      recebeLeads: true,
      perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO"] },
      id: excluir ? { not: excluir } : undefined,
    },
    select: { id: true, bairros: true, linhasVenda: true },
    orderBy: { criadoEm: "asc" },
  });
}

/**
 * Escolhe o vendedor do lead pela regra da empresa. Região e linha restringem os candidatos;
 * sem candidato, vale o rodízio. Dentro do grupo, rodízio pelo cursor da empresa.
 */
async function escolherVendedor(
  tx: Prisma.TransactionClient,
  empresaId: string,
  lead: { bairro?: string | null; linhaTipo?: string | null },
  excluir?: string | null,
): Promise<string | null> {
  const empresa = await tx.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { modoDistribuicao: true, cursorRodizio: true } });
  let pool = await candidatos(empresaId, excluir);
  if (pool.length === 0 && excluir) pool = await candidatos(empresaId);
  if (pool.length === 0) return null;
  let grupo = pool;
  if (empresa.modoDistribuicao === "REGIAO" && lead.bairro) {
    const b = normalizar(lead.bairro);
    const naRegiao = pool.filter((v) => v.bairros.some((x) => normalizar(x) === b));
    if (naRegiao.length) grupo = naRegiao;
  }
  if (empresa.modoDistribuicao === "LINHA" && lead.linhaTipo) {
    const naLinha = pool.filter((v) => v.linhasVenda.includes(lead.linhaTipo!));
    if (naLinha.length) grupo = naLinha;
  }
  const escolhido = grupo[empresa.cursorRodizio % grupo.length];
  await tx.empresa.update({ where: { id: empresaId }, data: { cursorRodizio: { increment: 1 } } });
  return escolhido.id;
}

async function prazoDe(empresaId: string, agora: Date) {
  const { minutosRespostaLead } = await prisma.empresa.findUniqueOrThrow({ where: { id: empresaId }, select: { minutosRespostaLead: true } });
  return new Date(agora.getTime() + minutosRespostaLead * 60_000);
}

export async function criarLead(ctx: Contexto, entrada: z.input<typeof novoLead>, agora = new Date()) {
  exigirPerfil(ctx, ...CRIAM);
  const d = validar(novoLead, entrada);
  let linhaTipo: string | null = null;
  if (d.linhaId) {
    const l = await dbDaEmpresa(ctx.empresaId).linhaServico.findFirst({ where: { id: d.linhaId }, select: { tipo: true } });
    if (!l) throw new ErroDominio("INVALIDO", "Linha de serviço inválida.");
    linhaTipo = l.tipo;
  }
  const prazo = await prazoDe(ctx.empresaId, agora);
  return prisma.$transaction(async (tx) => {
    const responsavelId = await escolherVendedor(tx, ctx.empresaId, { bairro: d.bairro, linhaTipo });
    const lead = await tx.lead.create({
      data: {
        ...d,
        empresaId: ctx.empresaId,
        responsavelId,
        atribuidoEm: responsavelId ? agora : null,
        prazoResposta: responsavelId ? prazo : null,
        criadoEm: agora,
      },
    });
    await tx.leadEvento.createMany({
      data: [
        { empresaId: ctx.empresaId, leadId: lead.id, tipo: "CRIADO", usuarioId: ctx.usuarioId, criadoEm: agora },
        ...(responsavelId ? [{ empresaId: ctx.empresaId, leadId: lead.id, tipo: "ATRIBUIDO" as const, usuarioId: responsavelId, criadoEm: agora }] : []),
      ],
    });
    return lead;
  });
}

/** Repasse automático de leads sem resposta no prazo. Rodado ao abrir a fila (e por agendamento, se houver). */
export async function redistribuirVencidos(empresaId: string, agora = new Date()): Promise<number> {
  const vencidos = await prisma.lead.findMany({
    where: { empresaId, status: "NOVO", respondidoEm: null, prazoResposta: { lt: agora } },
    select: { id: true, responsavelId: true, bairro: true, linhaId: true },
  });
  const prazo = await prazoDe(empresaId, agora);
  let n = 0;
  for (const l of vencidos) {
    await prisma.$transaction(async (tx) => {
      const linha = l.linhaId ? await tx.linhaServico.findUnique({ where: { id: l.linhaId }, select: { tipo: true } }) : null;
      const novo = await escolherVendedor(tx, empresaId, { bairro: l.bairro, linhaTipo: linha?.tipo }, l.responsavelId);
      if (!novo || novo === l.responsavelId) {
        await tx.lead.update({ where: { id: l.id }, data: { prazoResposta: prazo } });
        return;
      }
      const r = await tx.lead.updateMany({
        where: { id: l.id, responsavelId: l.responsavelId, status: "NOVO", respondidoEm: null },
        data: { responsavelId: novo, atribuidoEm: agora, prazoResposta: prazo },
      });
      if (r.count === 0) return;
      await tx.leadEvento.create({
        data: { empresaId, leadId: l.id, tipo: "REPASSADO", usuarioId: novo, detalhe: "Sem resposta no prazo", criadoEm: agora },
      });
      n += 1;
    });
  }
  return n;
}

function filtroLeads(ctx: Contexto): Prisma.LeadWhereInput {
  return temPerfil(ctx.perfis, ...GESTAO, "ATENDENTE") ? {} : { responsavelId: ctx.usuarioId };
}

export async function listarLeads(ctx: Contexto, { status }: { status?: ("NOVO" | "EM_ATENDIMENTO" | "CONVERTIDO" | "PERDIDO")[] }) {
  return dbDaEmpresa(ctx.empresaId).lead.findMany({
    where: { ...filtroLeads(ctx), status: status ? { in: status } : undefined },
    include: { responsavel: { select: { id: true, nome: true } } },
    orderBy: [{ prazoResposta: "asc" }, { criadoEm: "desc" }],
    take: 200,
  });
}

async function leadVisivel(ctx: Contexto, id: string) {
  const l = await dbDaEmpresa(ctx.empresaId).lead.findFirst({ where: { id, ...filtroLeads(ctx) } });
  if (!l) throw naoEncontrado("Lead");
  return l;
}

export async function atenderLead(ctx: Contexto, id: string, agora = new Date()) {
  const l = await leadVisivel(ctx, id);
  if (l.status !== "NOVO" && l.status !== "EM_ATENDIMENTO") throw new ErroDominio("INVALIDO", "Este lead já foi encerrado.");
  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data: { status: "EM_ATENDIMENTO", respondidoEm: l.respondidoEm ?? agora } }),
    prisma.leadEvento.create({ data: { empresaId: ctx.empresaId, leadId: id, tipo: "RESPONDIDO", usuarioId: ctx.usuarioId, criadoEm: agora } }),
  ]);
}

/** Passa o lead adiante: para um vendedor escolhido (gestão ou o próprio responsável) ou para o próximo da regra. */
export async function passarLead(ctx: Contexto, id: string, paraId?: string, agora = new Date()) {
  const l = await leadVisivel(ctx, id);
  if (l.status === "CONVERTIDO" || l.status === "PERDIDO") throw new ErroDominio("INVALIDO", "Este lead já foi encerrado.");
  const prazo = await prazoDe(ctx.empresaId, agora);
  await prisma.$transaction(async (tx) => {
    let novo = paraId ?? null;
    if (novo) {
      const ok = await tx.usuario.findFirst({ where: { id: novo, empresaId: ctx.empresaId, ativo: true, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "GESTOR_COMERCIAL"] } } });
      if (!ok) throw new ErroDominio("INVALIDO", "Escolha um vendedor ativo.");
    } else {
      const linha = l.linhaId ? await tx.linhaServico.findUnique({ where: { id: l.linhaId }, select: { tipo: true } }) : null;
      novo = await escolherVendedor(tx, ctx.empresaId, { bairro: l.bairro, linhaTipo: linha?.tipo }, l.responsavelId);
    }
    await tx.lead.update({ where: { id }, data: { responsavelId: novo, atribuidoEm: agora, prazoResposta: prazo, respondidoEm: null, status: "NOVO" } });
    await tx.leadEvento.create({ data: { empresaId: ctx.empresaId, leadId: id, tipo: "REPASSADO", usuarioId: novo, detalhe: `Passado por ${ctx.nome}`, criadoEm: agora } });
  });
}

const conversao = z.object({ donoId: z.string().nullable().optional(), clienteId: z.string().optional() });

/** Converte o lead em cliente (novo ou existente). O dono da carteira padrão é o responsável pelo lead. */
export async function converterLead(ctx: Contexto, id: string, entrada: z.input<typeof conversao> = {}) {
  const l = await leadVisivel(ctx, id);
  if (l.status === "CONVERTIDO" || l.status === "PERDIDO") throw new ErroDominio("INVALIDO", "Este lead já foi encerrado.");
  const d = validar(conversao, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  // Escolher outro dono (quem recebe a comissão) é decisão da gestão.
  if (d.donoId !== undefined && d.donoId !== l.responsavelId) exigirPerfil(ctx, "GESTOR_COMERCIAL");
  const donoId = d.donoId === undefined ? l.responsavelId : d.donoId;
  if (donoId) {
    const ok = await db.usuario.findFirst({
      where: { id: donoId, ativo: true, perfis: { hasSome: ["VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "GESTOR_COMERCIAL", "DONO"] } },
      select: { id: true },
    });
    if (!ok) throw new ErroDominio("INVALIDO", "O responsável pela carteira precisa ser um vendedor ativo.");
  }
  if (d.clienteId && !(await db.cliente.findFirst({ where: { AND: [{ id: d.clienteId }, await filtroCarteira(ctx)] }, select: { id: true } }))) {
    throw naoEncontrado("Cliente");
  }
  return prisma.$transaction(async (tx) => {
    let cliente;
    if (d.clienteId) {
      cliente = await tx.cliente.findFirst({ where: { id: d.clienteId, empresaId: ctx.empresaId } });
      if (!cliente) throw naoEncontrado("Cliente");
    } else {
      cliente = await tx.cliente.create({
        data: { empresaId: ctx.empresaId, nome: l.nome, telefone: l.telefone, whatsapp: l.whatsapp, origem: l.origem, donoId, observacoes: l.mensagem },
      });
    }
    const r = await tx.lead.updateMany({
      where: { id, status: { in: ["NOVO", "EM_ATENDIMENTO"] } },
      data: { status: "CONVERTIDO", clienteId: cliente.id, respondidoEm: l.respondidoEm ?? new Date() },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "Este lead já foi encerrado.");
    await tx.leadEvento.create({ data: { empresaId: ctx.empresaId, leadId: id, tipo: "CONVERTIDO", usuarioId: ctx.usuarioId } });
    return cliente;
  });
}

export async function perderLead(ctx: Contexto, id: string, motivo: string) {
  const l = await leadVisivel(ctx, id);
  if (l.status === "CONVERTIDO" || l.status === "PERDIDO") throw new ErroDominio("INVALIDO", "Este lead já foi encerrado.");
  const m = validar(z.string().trim().min(2, "Informe o motivo da perda.").max(200), motivo);
  await prisma.$transaction([
    prisma.lead.update({ where: { id }, data: { status: "PERDIDO", motivoPerda: m } }),
    prisma.leadEvento.create({ data: { empresaId: ctx.empresaId, leadId: id, tipo: "PERDIDO", usuarioId: ctx.usuarioId, detalhe: m } }),
  ]);
}
