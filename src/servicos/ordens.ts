import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { totaisOpcao } from "@/lib/orcamento-calculo";
import { limitesDia } from "@/lib/datas";
import { temPerfil } from "@/lib/permissoes";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { arquivoDaEmpresa } from "./arquivos";
import { consumirNaOS } from "./estoque";

const ESCRITORIO = ["ATENDENTE", "ENGENHEIRO", "GESTOR_COMERCIAL"] as const;
const TIPOS = ["ATENDIMENTO", "INSTALACAO", "MANUTENCAO", "VISITA_TECNICA", "LAUDO", "RETORNO_GARANTIA"] as const;

const nova = z.object({
  tipo: z.enum(TIPOS),
  titulo: z.string().trim().min(2, "Informe o título.").max(120),
  descricao: z.string().trim().max(4000).optional(),
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  linhaId: z.string().min(1).optional(),
  tecnicoId: z.string().min(1).optional(),
  agendadaPara: z.date().optional(),
  duracaoMin: z.number().int().min(5).max(24 * 60).optional(),
  orcamentoId: z.string().min(1).optional(),
  projetoId: z.string().min(1).optional(),
});

async function conferirTecnico(db: ReturnType<typeof dbDaEmpresa>, tecnicoId?: string) {
  if (!tecnicoId) return;
  const t = await db.usuario.findFirst({ where: { id: tecnicoId, ativo: true, perfis: { has: "TECNICO" } }, select: { id: true } });
  if (!t) throw new ErroDominio("INVALIDO", "Escolha um técnico ativo.", { tecnicoId: "Escolha um técnico ativo." });
}

/** Cria a OS (uso interno também: despacho do plantão e retorno). */
export async function criarOSInterna(
  tx: Prisma.TransactionClient,
  empresaId: string,
  dados: z.output<typeof nova> & { chamadoId?: string; osOrigemId?: string; contratoId?: string; criadoPorId: string },
) {
  const { proximoNumeroOS } = await tx.empresa.update({ where: { id: empresaId }, data: { proximoNumeroOS: { increment: 1 } }, select: { proximoNumeroOS: true } });
  return tx.ordemServico.create({ data: { ...dados, empresaId, numero: proximoNumeroOS - 1 } });
}

export async function criarOS(ctx: Contexto, entrada: z.input<typeof nova>) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const d = validar(nova, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  if (d.orcamentoId && !(await db.orcamento.findFirst({ where: { id: d.orcamentoId, clienteId: d.clienteId, status: "APROVADO" }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Orçamento aprovado não encontrado para este cliente.");
  await conferirTecnico(db, d.tecnicoId);
  if (d.projetoId && !(await db.projeto.findFirst({ where: { id: d.projetoId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Obra não é deste cliente.");
  if (d.linhaId && !(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  const imovelId = d.imovelId ?? (await db.imovel.findFirst({ where: { clienteId: d.clienteId }, orderBy: { criadoEm: "asc" }, select: { id: true } }))?.id;
  return prisma.$transaction((tx) => criarOSInterna(tx, ctx.empresaId, { ...d, imovelId, criadoPorId: ctx.usuarioId }));
}

const INCLUI = {
  itens: { orderBy: { criadoEm: "asc" } },
  fotos: { orderBy: { criadaEm: "asc" } },
} as const;

function filtroVisivel(ctx: Contexto): Prisma.OrdemServicoWhereInput {
  return temPerfil(ctx.perfis, "DONO", ...ESCRITORIO, "FINANCEIRO") ? {} : { tecnicoId: ctx.usuarioId };
}

export async function obterOS(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const os = await db.ordemServico.findFirst({ where: { id, ...filtroVisivel(ctx) }, include: INCLUI });
  if (!os) throw naoEncontrado("Ordem de serviço");
  const [cliente, imovel, tecnico] = await Promise.all([
    db.cliente.findFirst({ where: { id: os.clienteId }, select: { id: true, nome: true, whatsapp: true, telefone: true } }),
    os.imovelId ? db.imovel.findFirst({ where: { id: os.imovelId } }) : null,
    os.tecnicoId ? db.usuario.findFirst({ where: { id: os.tecnicoId }, select: { nome: true } }) : null,
  ]);
  return { ...os, cliente, imovel, tecnico: tecnico?.nome ?? null, totais: totaisOpcao(os.itens) };
}

/** Agenda do dia por técnico (para o despacho e para reagendar). */
export async function agendaEquipe(ctx: Contexto, dia: string) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const { ini, fim } = limitesDia(dia);
  const db = dbDaEmpresa(ctx.empresaId);
  const [tecnicos, ordens, semData] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfis: { has: "TECNICO" } }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.ordemServico.findMany({ where: { agendadaPara: { gte: ini, lt: fim }, status: { not: "CANCELADA" } }, orderBy: { agendadaPara: "asc" } }),
    db.ordemServico.findMany({ where: { OR: [{ agendadaPara: null }, { tecnicoId: null }], status: { in: ["AGENDADA"] } }, orderBy: { criadaEm: "asc" }, take: 50 }),
  ]);
  const clientes = Object.fromEntries(
    (await db.cliente.findMany({ where: { id: { in: [...new Set([...ordens, ...semData].map((o) => o.clienteId))] } }, select: { id: true, nome: true } })).map((c) => [c.id, c.nome]),
  );
  const comCliente = <T extends { clienteId: string }>(o: T) => ({ ...o, cliente: clientes[o.clienteId] });
  return Object.assign(
    tecnicos.map((t) => ({ ...t, ordens: ordens.filter((o) => o.tecnicoId === t.id).map(comCliente) })),
    { pendentes: semData.map(comCliente) },
  );
}

export async function minhaAgenda(ctx: Contexto, dia: string) {
  const { ini, fim } = limitesDia(dia);
  const db = dbDaEmpresa(ctx.empresaId);
  const ordens = await db.ordemServico.findMany({
    where: { tecnicoId: ctx.usuarioId, status: { in: ["AGENDADA", "EM_EXECUCAO", "CONCLUIDA"] }, OR: [{ agendadaPara: { gte: ini, lt: fim } }, { status: "EM_EXECUCAO" }] },
    orderBy: [{ agendadaPara: "asc" }],
  });
  const clientes = Object.fromEntries((await db.cliente.findMany({ where: { id: { in: ordens.map((o) => o.clienteId) } }, select: { id: true, nome: true } })).map((c) => [c.id, c.nome]));
  const imoveis = Object.fromEntries((await db.imovel.findMany({ where: { id: { in: ordens.map((o) => o.imovelId).filter((x): x is string => Boolean(x)) } } })).map((i) => [i.id, i]));
  return ordens.map((o) => ({ ...o, cliente: clientes[o.clienteId], imovel: o.imovelId ? imoveis[o.imovelId] : null }));
}

const reagenda = z.object({ tecnicoId: z.string().min(1).nullable().optional(), agendadaPara: z.date().nullable().optional(), duracaoMin: z.number().int().min(5).max(1440).optional() });

export async function reagendarOS(ctx: Contexto, id: string, entrada: z.input<typeof reagenda>) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const d = validar(reagenda, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  await conferirTecnico(db, d.tecnicoId ?? undefined);
  const r = await db.ordemServico.updateMany({ where: { id, status: "AGENDADA" }, data: d });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Só OS agendada pode ser reagendada.");
}

export async function cancelarOS(ctx: Contexto, id: string, motivo: string, agora = new Date()) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const m = validar(z.string().trim().min(3, "Informe o motivo.").max(500), motivo);
  const r = await dbDaEmpresa(ctx.empresaId).ordemServico.updateMany({ where: { id, status: { in: ["AGENDADA", "EM_EXECUCAO"] } }, data: { status: "CANCELADA", canceladaEm: agora, motivoCancelamento: m } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "OS já encerrada.");
}

async function minhaOS(ctx: Contexto, id: string, status?: ("AGENDADA" | "EM_EXECUCAO")[]) {
  const os = await dbDaEmpresa(ctx.empresaId).ordemServico.findFirst({ where: { id, tecnicoId: ctx.usuarioId } });
  if (!os) throw naoEncontrado("Ordem de serviço");
  if (status && !status.includes(os.status as "AGENDADA")) {
    throw new ErroDominio("INVALIDO", os.status === "AGENDADA" ? "Inicie a OS antes." : "OS já encerrada.");
  }
  return os;
}

export async function iniciarOS(ctx: Contexto, id: string, agora = new Date()) {
  await minhaOS(ctx, id, ["AGENDADA"]);
  const r = await prisma.ordemServico.updateMany({ where: { id, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, status: "AGENDADA" }, data: { status: "EM_EXECUCAO", iniciadaEm: agora } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "A OS foi alterada. Atualize a tela.");
}

/** Dentro da transação: trava a OS e confere que ainda está em execução com este técnico. */
async function travarEmExecucao(tx: Prisma.TransactionClient, ctx: Contexto, id: string) {
  const r = await tx.ordemServico.updateMany({ where: { id, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, status: "EM_EXECUCAO" }, data: { atualizadaEm: new Date() } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "A OS não está em execução com você.");
}

const MAX_FOTOS_OS = 30;

const item = z
  .object({ itemCatalogoId: z.string().min(1).optional(), descricao: z.string().trim().max(200).optional(), quantidade: z.number({ error: "Informe a quantidade." }).positive("Quantidade maior que zero.").max(10000) })
  .refine((i) => i.itemCatalogoId || i.descricao, "Escolha um item ou descreva.");

export async function adicionarItemOS(ctx: Contexto, id: string, entrada: z.input<typeof item>) {
  await minhaOS(ctx, id, ["EM_EXECUCAO"]);
  const d = validar(item, entrada);
  const c = d.itemCatalogoId ? await dbDaEmpresa(ctx.empresaId).itemCatalogo.findFirst({ where: { id: d.itemCatalogoId } }) : null;
  if (d.itemCatalogoId && !c) throw new ErroDominio("INVALIDO", "Item do catálogo inválido.");
  return prisma.$transaction(async (tx) => {
    await travarEmExecucao(tx, ctx, id);
    const criado = await tx.itemOS.create({
      data: {
        empresaId: ctx.empresaId, osId: id, itemCatalogoId: c?.id, descricao: d.descricao || c!.nome, quantidade: d.quantidade,
        precoUnitCentavos: c?.precoCentavos ?? 0, custoUnitCentavos: c?.custoCentavos ?? 0,
      },
    });
    // Material sai do estoque do veículo do técnico (ou do almoxarifado).
    if (c?.tipo === "PRODUTO") {
      await consumirNaOS(tx, { empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, usuarioId: ctx.usuarioId, itemId: c.id, quantidade: d.quantidade, osId: id });
    }
    return criado;
  });
}

export async function removerItemOS(ctx: Contexto, osId: string, itemId: string) {
  await minhaOS(ctx, osId, ["EM_EXECUCAO"]);
  await prisma.$transaction(async (tx) => {
    const item = await tx.itemOS.findFirst({ where: { id: itemId, osId, empresaId: ctx.empresaId } });
    if (!item) return;
    await tx.itemOS.delete({ where: { id: item.id } });
    const c = item.itemCatalogoId ? await tx.itemCatalogo.findUnique({ where: { id: item.itemCatalogoId }, select: { tipo: true } }) : null;
    // Devolve ao mesmo lugar de onde saiu (consumo negativo).
    if (c?.tipo === "PRODUTO") await consumirNaOS(tx, { empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, usuarioId: ctx.usuarioId, itemId: item.itemCatalogoId!, quantidade: -item.quantidade, osId });
  });
}

export async function adicionarFotoOS(ctx: Contexto, id: string, entrada: { arquivoId: string; momento: "ANTES" | "DEPOIS" | "OUTRO"; legenda?: string }) {
  await minhaOS(ctx, id, ["EM_EXECUCAO"]);
  const d = validar(z.object({ arquivoId: z.string().min(1), momento: z.enum(["ANTES", "DEPOIS", "OUTRO"]), legenda: z.string().trim().max(200).optional() }), entrada);
  if (!(await arquivoDaEmpresa(ctx, d.arquivoId))) throw new ErroDominio("INVALIDO", "Foto não encontrada.");
  return prisma.$transaction(async (tx) => {
    await travarEmExecucao(tx, ctx, id);
    if ((await tx.fotoOS.count({ where: { osId: id } })) >= MAX_FOTOS_OS) throw new ErroDominio("INVALIDO", `Limite de ${MAX_FOTOS_OS} fotos por OS.`);
    return tx.fotoOS.create({ data: { ...d, empresaId: ctx.empresaId, osId: id } });
  });
}

export async function assinarOS(ctx: Contexto, id: string, entrada: { arquivoId: string; nome: string }) {
  await minhaOS(ctx, id, ["EM_EXECUCAO"]);
  const d = validar(z.object({ arquivoId: z.string().min(1), nome: z.string().trim().min(2, "Informe o nome de quem assinou.").max(120) }), entrada);
  if (!(await arquivoDaEmpresa(ctx, d.arquivoId))) throw new ErroDominio("INVALIDO", "Assinatura não encontrada.");
  const r = await prisma.ordemServico.updateMany({ where: { id, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, status: "EM_EXECUCAO" }, data: { assinaturaId: d.arquivoId, assinadoPorNome: d.nome } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "A OS não está em execução com você.");
}

/** Garantia: maior garantia entre os serviços do catálogo usados; sem nenhuma, a padrão da empresa. */
async function calcularGarantia(tx: Prisma.TransactionClient, empresaId: string, osId: string, agora: Date) {
  const itens = await tx.itemOS.findMany({ where: { osId }, select: { itemCatalogoId: true } });
  const ids = itens.map((i) => i.itemCatalogoId).filter((x): x is string => Boolean(x));
  const servicos = await tx.itemCatalogo.findMany({ where: { id: { in: ids }, tipo: "SERVICO", garantiaDias: { not: null } }, select: { garantiaDias: true } });
  const dias = servicos.length
    ? Math.max(...servicos.map((s) => s.garantiaDias!))
    : ((await tx.prazo.findFirst({ where: { empresaId, chave: "garantia.servico" } }))?.valor ?? 90);
  return new Date(agora.getTime() + dias * 86_400_000);
}

const conclusao = z
  .object({ relatorio: z.string().trim().min(3, "Descreva o que foi feito.").max(4000), semAssinatura: z.string().trim().max(200).optional() })
  .refine((c) => c.semAssinatura === undefined || c.semAssinatura.length >= 3, "Explique por que não há assinatura.");

export async function concluirOS(ctx: Contexto, id: string, entrada: z.input<typeof conclusao>, agora = new Date()) {
  const os = await minhaOS(ctx, id, ["EM_EXECUCAO"]);
  const d = validar(conclusao, entrada);
  if (!os.assinaturaId && !d.semAssinatura) throw new ErroDominio("INVALIDO", "Colete a assinatura do cliente ou explique por que não foi possível.");
  await concluirInterno(ctx.empresaId, id, d.semAssinatura ? `${d.relatorio}\n(Sem assinatura: ${d.semAssinatura})` : d.relatorio, agora);
}

/** Conclusão usada também pelo plantão ao resolver o chamado. */
export async function concluirInterno(empresaId: string, id: string, relatorio: string, agora: Date, tx?: Prisma.TransactionClient) {
  const rodar = async (t: Prisma.TransactionClient) => {
    const garantiaAte = await calcularGarantia(t, empresaId, id, agora);
    const r = await t.ordemServico.updateMany({
      where: { id, empresaId, status: { in: ["AGENDADA", "EM_EXECUCAO"] } },
      data: { status: "CONCLUIDA", concluidaEm: agora, relatorio, garantiaAte, iniciadaEm: undefined },
    });
    if (r.count === 0) throw new ErroDominio("INVALIDO", "OS já encerrada.");
    await t.ordemServico.updateMany({ where: { id, iniciadaEm: null }, data: { iniciadaEm: agora } });
  };
  return tx ? rodar(tx) : prisma.$transaction(rodar);
}

const retorno = z.object({ motivo: z.string().trim().min(3, "Descreva o problema.").max(1000), agendadaPara: z.date().optional(), tecnicoId: z.string().min(1).optional() });

/** Retorno: nova OS ligada à original; marca se está na garantia. */
export async function abrirRetorno(ctx: Contexto, osId: string, entrada: z.input<typeof retorno>, agora = new Date()) {
  exigirPerfil(ctx, ...ESCRITORIO);
  const d = validar(retorno, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  const orig = await db.ordemServico.findFirst({ where: { id: osId, status: "CONCLUIDA" } });
  if (!orig) throw new ErroDominio("INVALIDO", "Retorno só de OS concluída.");
  await conferirTecnico(db, d.tecnicoId);
  const emGarantia = Boolean(orig.garantiaAte && orig.garantiaAte >= agora);
  const linhaId = orig.linhaId && (await db.linhaServico.findFirst({ where: { id: orig.linhaId }, select: { id: true } })) ? orig.linhaId : undefined;
  return prisma.$transaction((tx) =>
    criarOSInterna(tx, ctx.empresaId, {
      tipo: "RETORNO_GARANTIA",
      titulo: `Retorno da OS #${orig.numero}${emGarantia ? " (em garantia)" : " (fora da garantia)"}`,
      descricao: d.motivo,
      clienteId: orig.clienteId,
      imovelId: orig.imovelId ?? undefined,
      linhaId,
      tecnicoId: d.tecnicoId ?? orig.tecnicoId ?? undefined,
      agendadaPara: d.agendadaPara,
      osOrigemId: orig.id,
      criadoPorId: ctx.usuarioId,
    }),
  );
}

export async function listarOS(ctx: Contexto, filtro: { status?: ("AGENDADA" | "EM_EXECUCAO" | "CONCLUIDA" | "CANCELADA")[]; clienteId?: string } = {}) {
  const db = dbDaEmpresa(ctx.empresaId);
  const ordens = await db.ordemServico.findMany({
    where: { ...filtroVisivel(ctx), status: filtro.status ? { in: filtro.status } : undefined, clienteId: filtro.clienteId },
    orderBy: { criadaEm: "desc" },
    take: 200,
  });
  const clientes = Object.fromEntries((await db.cliente.findMany({ where: { id: { in: ordens.map((o) => o.clienteId) } }, select: { id: true, nome: true } })).map((c) => [c.id, c.nome]));
  const tecnicos = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: ordens.map((o) => o.tecnicoId).filter((x): x is string => Boolean(x)) } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return ordens.map((o) => ({ ...o, cliente: clientes[o.clienteId], tecnico: o.tecnicoId ? tecnicos[o.tecnicoId] : null }));
}

/**
 * Regra única de retrabalho: das OS concluídas, quais tiveram retorno em garantia aberto
 * dentro da janela configurada da empresa (prazo "retrabalho.janela", padrão 30 dias).
 * Conta na OS de origem (o mês da OS original), não no mês do retorno.
 */
export async function retornosNaJanela(db: ReturnType<typeof dbDaEmpresa>, concluidas: { id: string; concluidaEm: Date | null }[]) {
  const janela = ((await db.prazo.findFirst({ where: { chave: "retrabalho.janela" }, select: { valor: true } }))?.valor ?? 30) * 86_400_000;
  if (!concluidas.length) return { comRetorno: new Set<string>(), janelaDias: janela / 86_400_000 };
  const retornos = await db.ordemServico.findMany({ where: { tipo: "RETORNO_GARANTIA", osOrigemId: { in: concluidas.map((c) => c.id) }, status: { not: "CANCELADA" } }, select: { osOrigemId: true, criadaEm: true } });
  const porId = new Map(concluidas.map((c) => [c.id, c]));
  const comRetorno = new Set(
    retornos.filter((r) => {
      const o = porId.get(r.osOrigemId!);
      return o?.concluidaEm && r.criadaEm.getTime() - o.concluidaEm.getTime() <= janela;
    }).map((r) => r.osOrigemId!),
  );
  return { comRetorno, janelaDias: janela / 86_400_000 };
}

/** Resolvido na 1ª visita e retrabalho no período (pelas OS concluídas). */
export async function metricasOS(ctx: Contexto, de: Date, ate: Date) {
  const db = dbDaEmpresa(ctx.empresaId);
  const concluidas = await db.ordemServico.findMany({ where: { status: "CONCLUIDA", concluidaEm: { gte: de, lt: ate }, tipo: { not: "RETORNO_GARANTIA" } }, select: { id: true, concluidaEm: true } });
  const { comRetorno } = await retornosNaJanela(db, concluidas);
  const n = concluidas.length;
  return { concluidas: n, retornos: comRetorno.size, retrabalho: n ? comRetorno.size / n : 0, primeiraVisita: n ? (n - comRetorno.size) / n : 0 };
}

/** Confere, antes de gravar foto/assinatura vinda do campo, que a OS é do técnico e está em execução. */
export async function exigirOSEmExecucao(ctx: Contexto, id: string) {
  await minhaOS(ctx, id, ["EM_EXECUCAO"]);
}
