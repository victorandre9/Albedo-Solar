import { randomBytes } from "node:crypto";
import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { totaisOpcao, vencido } from "@/lib/orcamento-calculo";
import { somarPrazo } from "@/lib/prazos";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { filtroCarteira } from "./carteira";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { aoAprovarOrcamento, aoCancelarOrcamento } from "./comissoes";
import { projetoDoOrcamento } from "./projetos";

/** Teto por opção para caber no inteiro do banco (comissão e funil). */
const LIMITE_TOTAL = 2_000_000_000;

const VENDEM = ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ATENDENTE", "ENGENHEIRO", "TECNICO"] as const;
const VEEM_TODOS = ["DONO", "GESTOR_COMERCIAL", "FINANCEIRO", "ATENDENTE"] as const;

const item = z
  .object({
    itemCatalogoId: z.string().min(1).optional(),
    descricao: z.string().trim().max(200).optional(),
    quantidade: z.number({ error: "Informe a quantidade." }).positive("Quantidade deve ser maior que zero.").max(100000),
    precoUnitCentavos: z.number().int().min(0).max(2_147_483_647).optional(),
  })
  .refine((i) => i.itemCatalogoId || (i.descricao && i.precoUnitCentavos !== undefined), "Item avulso precisa de descrição e preço.");

const novo = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  linhaId: z.string().min(1).optional(),
  negocioId: z.string().min(1).optional(),
  titulo: z.string().trim().min(2, "Dê um título ao orçamento.").max(120),
  observacoes: z.string().trim().max(4000).optional(),
  validadeDias: z.number().int().min(1).max(365).optional(),
  opcoes: z
    .array(z.object({ nivel: z.enum(["BASICA", "RECOMENDADA", "COMPLETA"]), nome: z.string().trim().min(1).max(60), descricao: z.string().trim().max(1000).optional(), potenciaKwp: z.number({ error: "Potência inválida." }).positive("Potência deve ser maior que zero.").max(100_000, "Potência acima do limite.").optional(), itens: z.array(item).max(40) }))
    .max(3)
    .min(1, "Inclua pelo menos uma opção com itens.")
    .refine((o) => o.every((x) => x.itens.length > 0), "Toda opção oferecida precisa ter itens.")
    .refine((o) => new Set(o.map((x) => x.nivel)).size === o.length, "Cada opção aparece uma vez."),
});

/** Quem vê o orçamento: gestão vê todos; os demais, os que fizeram ou de clientes da carteira. */
async function filtroOrcamentos(ctx: Contexto): Promise<Prisma.OrcamentoWhereInput> {
  if (temPerfil(ctx.perfis, ...VEEM_TODOS)) return {};
  return { OR: [{ vendedorId: ctx.usuarioId }, { cliente: await filtroCarteira(ctx) }] };
}

export async function criarOrcamento(ctx: Contexto, entrada: z.input<typeof novo>) {
  exigirPerfil(ctx, ...VENDEM);
  const d = validar(novo, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  const cliente = await db.cliente.findFirst({ where: { AND: [{ id: d.clienteId }, await filtroCarteira(ctx)] }, select: { id: true } });
  if (!cliente) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) {
    throw new ErroDominio("INVALIDO", "Imóvel não pertence ao cliente.");
  }
  if (d.linhaId && !(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  if (d.negocioId && !(await db.negocio.findFirst({ where: { id: d.negocioId, clienteId: d.clienteId }, select: { id: true } }))) {
    throw new ErroDominio("INVALIDO", "Negócio inválido para este cliente.");
  }
  const ids = [...new Set(d.opcoes.flatMap((o) => o.itens.map((i) => i.itemCatalogoId)).filter((x): x is string => Boolean(x)))];
  const catalogo = new Map((await db.itemCatalogo.findMany({ where: { id: { in: ids }, ativo: true } })).map((i) => [i.id, i]));
  if (catalogo.size !== ids.length) throw new ErroDominio("INVALIDO", "Item do catálogo inválido ou inativo.");

  for (const op of d.opcoes) {
    const total = op.itens.reduce((t, i) => t + i.quantidade * (i.itemCatalogoId ? catalogo.get(i.itemCatalogoId)!.precoCentavos : i.precoUnitCentavos!), 0);
    if (total > LIMITE_TOTAL) throw new ErroDominio("INVALIDO", "Valor total de uma opção acima do limite (R$ 20 milhões).");
  }
  const validadeDias = d.validadeDias ?? (await db.prazo.findFirst({ where: { chave: "orcamento.validade" } }))?.valor ?? 15;

  return prisma.$transaction(async (tx) => {
    const { proximoNumeroOrcamento: numero } = await tx.empresa.update({
      where: { id: ctx.empresaId },
      data: { proximoNumeroOrcamento: { increment: 1 } },
      select: { proximoNumeroOrcamento: true },
    });
    const { opcoes, ...resto } = d;
    return tx.orcamento.create({
      data: {
        ...resto,
        validadeDias,
        empresaId: ctx.empresaId,
        numero: numero - 1,
        vendedorId: ctx.usuarioId,
        tokenPublico: randomBytes(24).toString("base64url"),
        opcoes: {
          create: opcoes.map((o) => ({
            empresaId: ctx.empresaId,
            nivel: o.nivel,
            nome: o.nome,
            descricao: o.descricao,
            potenciaKwp: o.potenciaKwp,
            itens: {
              create: o.itens.map((i, ordem) => {
                const c = i.itemCatalogoId ? catalogo.get(i.itemCatalogoId)! : null;
                return {
                  empresaId: ctx.empresaId,
                  itemCatalogoId: c?.id,
                  descricao: i.descricao || c!.nome,
                  quantidade: i.quantidade,
                  // Item do catálogo usa sempre o preço do catálogo (desconto exige regra própria).
                  precoUnitCentavos: c ? c.precoCentavos : i.precoUnitCentavos!,
                  custoUnitCentavos: c?.custoCentavos ?? 0,
                  ordem,
                };
              }),
            },
          })),
        },
      },
    });
  });
}

const ORDEM_NIVEL = { BASICA: 0, RECOMENDADA: 1, COMPLETA: 2 };

type OpcaoBase = { nivel: keyof typeof ORDEM_NIVEL; itens: { quantidade: number; precoUnitCentavos: number; custoUnitCentavos: number }[] };

function comTotais<T extends { opcoes: OpcaoBase[] }>(o: T): Omit<T, "opcoes"> & { opcoes: (T["opcoes"][number] & { totais: ReturnType<typeof totaisOpcao> })[] } {
  return {
    ...o,
    opcoes: [...o.opcoes].sort((a, b) => ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel]).map((op) => ({ ...op, totais: totaisOpcao(op.itens) })),
  };
}

export async function obterOrcamento(ctx: Contexto, id: string) {
  const o = await dbDaEmpresa(ctx.empresaId).orcamento.findFirst({
    where: { AND: [{ id }, await filtroOrcamentos(ctx)] },
    include: {
      opcoes: { include: { itens: { orderBy: { ordem: "asc" } } } },
      cliente: { select: { id: true, nome: true, whatsapp: true, telefone: true, donoId: true } },
      imovel: true,
      linha: { select: { id: true, nome: true } },
      vendedor: { select: { id: true, nome: true } },
    },
  });
  if (!o) throw naoEncontrado("Orçamento");
  return comTotais(o);
}

export async function listarOrcamentos(ctx: Contexto, { status }: { status?: ("RASCUNHO" | "ENVIADO" | "APROVADO" | "RECUSADO" | "CANCELADO")[] }) {
  const lista = await dbDaEmpresa(ctx.empresaId).orcamento.findMany({
    where: { AND: [await filtroOrcamentos(ctx), status ? { status: { in: status } } : {}] },
    include: {
      opcoes: { include: { itens: true } },
      cliente: { select: { id: true, nome: true } },
      vendedor: { select: { id: true, nome: true } },
      linha: { select: { nome: true } },
    },
    orderBy: { criadoEm: "desc" },
    take: 200,
  });
  return lista.map(comTotais);
}

async function seu(ctx: Contexto, id: string) {
  const o = await dbDaEmpresa(ctx.empresaId).orcamento.findFirst({ where: { AND: [{ id }, await filtroOrcamentos(ctx)] } });
  if (!o) throw naoEncontrado("Orçamento");
  return o;
}

export async function enviarOrcamento(ctx: Contexto, id: string, agora = new Date()) {
  const o = await seu(ctx, id);
  if (o.status !== "RASCUNHO" && o.status !== "ENVIADO") throw new ErroDominio("INVALIDO", "Orçamento já encerrado.");
  const followup = (await dbDaEmpresa(ctx.empresaId).prazo.findFirst({ where: { chave: "orcamento.followup" } })) ?? { valor: 3, unidade: "DIAS" as const };
  const r = await prisma.orcamento.updateMany({
    where: { id, status: { in: ["RASCUNHO", "ENVIADO"] } },
    data: { status: "ENVIADO", enviadoEm: agora, proximoContatoEm: somarPrazo(agora, followup) },
  });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Orçamento já encerrado.");
}

export async function orcamentosPendentes(ctx: Contexto, agora = new Date()) {
  const lista = await listarOrcamentos(ctx, { status: ["ENVIADO"] });
  return lista
    .map((o) => ({
      ...o,
      diasSemRetorno: Math.floor((agora.getTime() - (o.enviadoEm?.getTime() ?? agora.getTime())) / 86_400_000),
      atrasado: Boolean(o.proximoContatoEm && o.proximoContatoEm <= agora),
      vencido: vencido(o.enviadoEm, o.validadeDias, agora),
    }))
    .sort((a, b) => b.diasSemRetorno - a.diasSemRetorno);
}

const retorno = z.object({ proximoContatoEm: z.date({ error: "Informe a data do próximo contato." }), nota: z.string().trim().max(500).optional() });

export async function registrarRetorno(ctx: Contexto, id: string, entrada: z.input<typeof retorno>, agora = new Date()) {
  const o = await seu(ctx, id);
  if (o.status !== "ENVIADO") throw new ErroDominio("INVALIDO", "Só orçamento enviado tem retorno.");
  const d = validar(retorno, entrada);
  if (d.proximoContatoEm <= agora) throw new ErroDominio("INVALIDO", "O próximo contato precisa ser no futuro.");
  const quando = agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  await prisma.orcamento.update({
    where: { id },
    data: {
      proximoContatoEm: d.proximoContatoEm,
      notasInternas: d.nota ? [o.notasInternas, `[${quando} · ${ctx.nome}] ${d.nota}`].filter(Boolean).join("\n") : undefined,
    },
  });
}

async function aplicarAprovacao(
  orc: { id: string; empresaId: string; status: string; enviadoEm: Date | null; validadeDias: number; negocioId: string | null },
  dados: { opcaoId: string; nome: string; via: string },
  agora: Date,
) {
  if (orc.status !== "ENVIADO") throw new ErroDominio("INVALIDO", "Este orçamento não está aberto para aprovação.");
  if (vencido(orc.enviadoEm, orc.validadeDias, agora)) throw new ErroDominio("INVALIDO", "A validade deste orçamento venceu. Peça um novo ao vendedor.");
  const opcao = await prisma.opcaoOrcamento.findFirst({ where: { id: dados.opcaoId, orcamentoId: orc.id }, include: { itens: true } });
  if (!opcao) throw new ErroDominio("INVALIDO", "Opção inválida.");
  const total = totaisOpcao(opcao.itens).totalCentavos;
  await prisma.$transaction(async (tx) => {
    // updateMany com status no filtro evita aprovação dupla em cliques simultâneos.
    const r = await tx.orcamento.updateMany({
      where: { id: orc.id, status: "ENVIADO" },
      data: { status: "APROVADO", aprovadoEm: agora, opcaoAprovadaId: opcao.id, aprovadoPorNome: dados.nome, aprovadoVia: dados.via },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "Este orçamento não está aberto para aprovação.");
    if (orc.negocioId) await tx.negocio.update({ where: { id: orc.negocioId }, data: { valorCentavos: total } });
    await aoAprovarOrcamento(tx, orc.id, agora);
    await projetoDoOrcamento(tx, orc.id, agora);
  });
}

const aprovacao = z.object({ opcaoId: z.string().min(1, "Escolha uma opção."), nome: z.string().trim().min(2, "Informe seu nome.").max(120) });

/** Aprovação pelo cliente no link público. */
export async function aprovarPorLink(token: string, entrada: z.input<typeof aprovacao>, agora = new Date()) {
  const d = validar(aprovacao, entrada);
  const orc = await prisma.orcamento.findUnique({ where: { tokenPublico: token } });
  if (!orc) throw naoEncontrado("Proposta");
  await aplicarAprovacao(orc, { ...d, via: "LINK" }, agora);
}

/** Aprovação registrada pela equipe (assinatura no papel, telefone, WhatsApp). */
export async function aprovarInterno(
  ctx: Contexto,
  id: string,
  entrada: { opcaoId: string; nome: string; via: "ASSINATURA" | "TELEFONE" | "WHATSAPP" },
  agora = new Date(),
) {
  // Aprovação sem o cliente clicar no link gera comissão: só gestão confirma.
  exigirPerfil(ctx, "GESTOR_COMERCIAL", "FINANCEIRO");
  const orc = await seu(ctx, id);
  const d = validar(aprovacao.extend({ via: z.enum(["ASSINATURA", "TELEFONE", "WHATSAPP"]) }), entrada);
  await aplicarAprovacao(orc, d, agora);
}

export async function recusarPorLink(token: string, motivo: string, agora = new Date()) {
  const m = validar(z.string().trim().max(500), motivo ?? "");
  const r = await prisma.orcamento.updateMany({
    where: { tokenPublico: token, status: "ENVIADO" },
    data: { status: "RECUSADO", recusadoEm: agora, motivo: m || "Recusado pelo cliente" },
  });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Esta proposta não está aberta.");
}

export async function recusarInterno(ctx: Contexto, id: string, motivo: string, agora = new Date()) {
  const o = await seu(ctx, id);
  const m = validar(z.string().trim().min(2, "Informe o motivo.").max(500), motivo);
  void o;
  const r = await prisma.orcamento.updateMany({ where: { id, status: { in: ["ENVIADO", "RASCUNHO"] } }, data: { status: "RECUSADO", recusadoEm: agora, motivo: m } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Orçamento já encerrado.");
}

/** Cancela (inclusive depois de aprovado: comissões não pagas são canceladas e as pagas estornadas). */
export async function cancelarOrcamento(ctx: Contexto, id: string, motivo: string, agora = new Date()) {
  const o = await seu(ctx, id);
  if (o.status === "APROVADO") exigirPerfil(ctx, "GESTOR_COMERCIAL", "FINANCEIRO");
  const m = validar(z.string().trim().min(2, "Informe o motivo.").max(500), motivo);
  await prisma.$transaction(async (tx) => {
    // O status decide pelo que o banco tem agora (evita corrida com aprovação ou outro cancelamento).
    const aprovado = await tx.orcamento.updateMany({ where: { id, status: "APROVADO" }, data: { status: "CANCELADO", canceladoEm: agora, motivo: m } });
    if (aprovado.count === 1) {
      await aoCancelarOrcamento(tx, id, agora);
      await tx.projeto.updateMany({ where: { orcamentoId: id, empresaId: ctx.empresaId, status: { in: ["ATIVO", "PAUSADO"] } }, data: { status: "CANCELADO" } });
      return;
    }
    const aberto = await tx.orcamento.updateMany({ where: { id, status: { in: ["RASCUNHO", "ENVIADO"] } }, data: { status: "CANCELADO", canceladoEm: agora, motivo: m } });
    if (aberto.count === 0) throw new ErroDominio("INVALIDO", "Orçamento já encerrado.");
  });
}

/** O que o cliente vê no link: sem custo, margem ou dados internos. Nulo se não estiver enviado/encerrado. */
export async function verPropostaPublica(token: string, agora = new Date()) {
  if (!token || token.length < 20) return null;
  const o = await prisma.orcamento.findUnique({
    where: { tokenPublico: token },
    include: {
      opcoes: { include: { itens: { orderBy: { ordem: "asc" } } } },
      cliente: { select: { nome: true } },
      empresa: { select: { nome: true, tema: true } },
      vendedor: { select: { nome: true } },
    },
  });
  if (!o || o.status === "RASCUNHO") return null;
  return {
    numero: o.numero,
    titulo: o.titulo,
    observacoes: o.observacoes,
    status: o.status,
    vencido: vencido(o.enviadoEm, o.validadeDias, agora),
    validoAte: o.enviadoEm ? new Date(o.enviadoEm.getTime() + o.validadeDias * 86_400_000) : null,
    aprovadoEm: o.aprovadoEm,
    opcaoAprovadaId: o.opcaoAprovadaId,
    cliente: o.cliente.nome,
    empresa: o.empresa.nome,
    temaEmpresa: o.empresa.tema,
    vendedor: o.vendedor.nome,
    opcoes: [...o.opcoes]
      .sort((a, b) => ORDEM_NIVEL[a.nivel] - ORDEM_NIVEL[b.nivel])
      .map((op) => ({
        id: op.id,
        nivel: op.nivel,
        nome: op.nome,
        descricao: op.descricao,
        potenciaKwp: op.potenciaKwp,
        totalCentavos: totaisOpcao(op.itens).totalCentavos,
        itens: op.itens.map((i) => ({ descricao: i.descricao, quantidade: i.quantidade, precoUnitCentavos: i.precoUnitCentavos })),
      })),
  };
}
