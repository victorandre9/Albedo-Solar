import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { exigirPerfil, type Contexto } from "./contexto";
import { conflito, ehViolacaoUnica, ErroDominio, naoEncontrado, validar } from "./erros";

const CADASTRAM = ["ENGENHEIRO", "ATENDENTE"] as const;

export const CHECKLIST_PADRAO = [
  { texto: "Pneus calibrados e sem dano", critico: true },
  { texto: "Freios funcionando", critico: true },
  { texto: "Faróis, lanternas e setas", critico: true },
  { texto: "Escada presa no rack", critico: true },
  { texto: "Extintor dentro da validade", critico: true },
  { texto: "Nível de óleo e água", critico: false },
  { texto: "Documento do veículo no carro", critico: false },
  { texto: "Veículo limpo e organizado", critico: false },
];

/** Itens do checklist (cria o padrão na primeira vez; a empresa edita depois). */
export async function itensChecklist(ctx: Contexto, tipo: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  if ((await db.modeloChecklistItem.count({ where: { tipo } })) === 0 && tipo === "VEICULO_SAIDA") {
    await db.modeloChecklistItem.createMany({ data: CHECKLIST_PADRAO.map((i, ordem) => ({ ...i, tipo, ordem, empresaId: ctx.empresaId })) });
  }
  return db.modeloChecklistItem.findMany({ where: { tipo, ativo: true }, orderBy: { ordem: "asc" } });
}

export async function salvarItemChecklist(ctx: Contexto, e: { id?: string; tipo: string; texto: string; critico: boolean; ativo?: boolean }) {
  exigirPerfil(ctx, "ENGENHEIRO");
  const d = validar(z.object({ id: z.string().optional(), tipo: z.string().min(1).max(40), texto: z.string().trim().min(3, "Descreva o item.").max(120), critico: z.boolean(), ativo: z.boolean().optional() }), e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (d.id) {
    const r = await db.modeloChecklistItem.updateMany({ where: { id: d.id, tipo: d.tipo }, data: { texto: d.texto, critico: d.critico, ativo: d.ativo ?? true } });
    if (r.count === 0) throw naoEncontrado("Item");
    return;
  }
  const ordem = await db.modeloChecklistItem.count({ where: { tipo: d.tipo } });
  await db.modeloChecklistItem.create({ data: { empresaId: ctx.empresaId, tipo: d.tipo, texto: d.texto, critico: d.critico, ordem } });
}

const veiculo = z.object({
  placa: z.string().transform((v) => v.replace(/[^a-z0-9]/gi, "").toUpperCase()).pipe(z.string().regex(/^[A-Z]{3}\d[A-Z0-9]\d{2}$/, "Placa inválida.")),
  modelo: z.string().trim().min(2, "Informe o modelo.").max(60),
  ano: z.number().int().min(1980).max(2100).optional(),
  kmAtual: z.number().int().min(0).max(5_000_000),
  vencimentoLicenciamento: z.date().optional(),
  vencimentoSeguro: z.date().optional(),
  proximaRevisaoKm: z.number().int().min(0).max(5_000_000).optional(),
});

export async function cadastrarVeiculo(ctx: Contexto, e: z.input<typeof veiculo>) {
  exigirPerfil(ctx, ...CADASTRAM);
  const d = validar(veiculo, e);
  try {
    return await prisma.$transaction(async (tx) => {
      const v = await tx.veiculo.create({ data: { ...d, empresaId: ctx.empresaId } });
      await tx.localEstoque.create({ data: { empresaId: ctx.empresaId, nome: `Veículo ${v.modelo} ${v.placa}`, tipo: "VEICULO", veiculoId: v.id } });
      return v;
    });
  } catch (err) {
    if (ehViolacaoUnica(err)) throw conflito("Já existe veículo com esta placa.");
    throw err;
  }
}

export async function atualizarVeiculo(ctx: Contexto, id: string, e: Partial<z.input<typeof veiculo>> & { situacao?: "ATIVO" | "MANUTENCAO" | "INATIVO" }) {
  exigirPerfil(ctx, ...CADASTRAM);
  const d = validar(veiculo.partial().omit({ placa: true }).extend({ situacao: z.enum(["ATIVO", "MANUTENCAO", "INATIVO"]).optional() }), e);
  const r = await dbDaEmpresa(ctx.empresaId).veiculo.updateMany({ where: { id }, data: d });
  if (r.count === 0) throw naoEncontrado("Veículo");
}

const checklist = z.object({
  km: z.number({ error: "Informe o km." }).int().min(0).max(5_000_000),
  respostas: z.array(z.object({ itemId: z.string().min(1), ok: z.boolean(), obs: z.string().trim().max(200).optional() })).min(1),
  fotosIds: z.array(z.string()).max(10).optional(),
});

/** Checklist de saída. Item crítico reprovado bloqueia o veículo; aprovado inicia o uso pelo técnico. */
export async function checklistSaida(ctx: Contexto, veiculoId: string, e: z.input<typeof checklist>, agora = new Date()) {
  exigirPerfil(ctx, "TECNICO");
  const d = validar(checklist, e);
  const db = dbDaEmpresa(ctx.empresaId);
  const v = await db.veiculo.findFirst({ where: { id: veiculoId } });
  if (!v) throw naoEncontrado("Veículo");
  if (v.situacao !== "ATIVO") throw new ErroDominio("INVALIDO", "Veículo fora de uso (manutenção ou inativo).");
  if (d.km < v.kmAtual) throw new ErroDominio("INVALIDO", `O km não pode ser menor que o último registrado (${v.kmAtual}).`, { km: "Km menor que o último." });
  const emUso = await db.usoVeiculo.findFirst({ where: { veiculoId, fim: null } });
  if (emUso && emUso.tecnicoId !== ctx.usuarioId) throw new ErroDominio("INVALIDO", "Veículo em uso por outro técnico.");
  const meu = await db.usoVeiculo.findFirst({ where: { tecnicoId: ctx.usuarioId, fim: null } });
  if (meu && meu.veiculoId !== veiculoId) throw new ErroDominio("INVALIDO", "Devolva o veículo atual antes de pegar outro.");
  const itens = await itensChecklist(ctx, "VEICULO_SAIDA");
  const porItem = new Map(d.respostas.map((r) => [r.itemId, r]));
  if (itens.some((i) => !porItem.has(i.id))) throw new ErroDominio("INVALIDO", "Responda todos os itens do checklist.");
  const respostas = itens.map((i) => ({ itemId: i.id, texto: i.texto, critico: i.critico, ok: porItem.get(i.id)!.ok, obs: porItem.get(i.id)!.obs }));
  const falhas = respostas.filter((r) => r.critico && !r.ok).map((r) => r.texto);
  const aprovado = falhas.length === 0;
  await prisma.$transaction(async (tx) => {
    await tx.checklistVeiculo.create({ data: { empresaId: ctx.empresaId, veiculoId, tecnicoId: ctx.usuarioId, km: d.km, respostas, aprovado, fotosIds: d.fotosIds ?? [], em: agora } });
    if (!aprovado) {
      await tx.veiculo.update({ where: { id: veiculoId }, data: { bloqueado: true, motivoBloqueio: `Checklist: ${falhas.join(", ")}` } });
      return;
    }
    await tx.veiculo.update({ where: { id: veiculoId }, data: { bloqueado: false, motivoBloqueio: null, kmAtual: d.km } });
    if (!meu) await tx.usoVeiculo.create({ data: { empresaId: ctx.empresaId, veiculoId, tecnicoId: ctx.usuarioId, kmInicio: d.km, inicio: agora } });
  });
  return { aprovado, falhas };
}

export async function liberarVeiculo(ctx: Contexto, veiculoId: string, motivo: string) {
  exigirPerfil(ctx, "ENGENHEIRO");
  const m = validar(z.string().trim().min(3, "Explique a liberação.").max(200), motivo);
  const r = await dbDaEmpresa(ctx.empresaId).veiculo.updateMany({ where: { id: veiculoId, bloqueado: true }, data: { bloqueado: false, motivoBloqueio: `Liberado por ${ctx.nome}: ${m}` } });
  if (r.count === 0) throw new ErroDominio("INVALIDO", "Veículo não está bloqueado.");
}

export async function meuVeiculo(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const uso = await db.usoVeiculo.findFirst({ where: { tecnicoId: ctx.usuarioId, fim: null } });
  if (!uso) return null;
  const [veiculo, ultimo] = await Promise.all([
    db.veiculo.findFirstOrThrow({ where: { id: uso.veiculoId } }),
    db.checklistVeiculo.findFirst({ where: { veiculoId: uso.veiculoId, tecnicoId: ctx.usuarioId }, orderBy: { em: "desc" } }),
  ]);
  return { uso, veiculo, checklist: ultimo };
}

export async function devolverVeiculo(ctx: Contexto, e: { km: number }, agora = new Date()) {
  exigirPerfil(ctx, "TECNICO");
  const km = validar(z.number({ error: "Informe o km." }).int().min(0).max(5_000_000), e.km);
  const db = dbDaEmpresa(ctx.empresaId);
  const uso = await db.usoVeiculo.findFirst({ where: { tecnicoId: ctx.usuarioId, fim: null } });
  if (!uso) throw new ErroDominio("INVALIDO", "Você não está com veículo.");
  if (km < uso.kmInicio) throw new ErroDominio("INVALIDO", `Km menor que o da saída (${uso.kmInicio}).`, { km: "Km menor que o da saída." });
  await prisma.$transaction([
    prisma.usoVeiculo.update({ where: { id: uso.id }, data: { kmFim: km, fim: agora } }),
    prisma.veiculo.update({ where: { id: uso.veiculoId }, data: { kmAtual: km } }),
  ]);
}

const abastecimento = z.object({
  veiculoId: z.string().min(1),
  km: z.number().int().min(0).max(5_000_000),
  litros: z.number().positive("Informe os litros.").max(500),
  valorCentavos: z.number().int().positive("Informe o valor.").max(10_000_000),
  fotoId: z.string().min(1).optional(),
});

export async function registrarAbastecimento(ctx: Contexto, e: z.input<typeof abastecimento>, agora = new Date()) {
  exigirPerfil(ctx, "TECNICO", ...CADASTRAM);
  const d = validar(abastecimento, e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.veiculo.findFirst({ where: { id: d.veiculoId }, select: { id: true } }))) throw naoEncontrado("Veículo");
  if (ctx.perfis.includes("TECNICO") && !ctx.perfis.some((p) => p === "DONO" || p === "ENGENHEIRO" || p === "ATENDENTE")) {
    const uso = await db.usoVeiculo.findFirst({ where: { tecnicoId: ctx.usuarioId, veiculoId: d.veiculoId, fim: null } });
    if (!uso) throw new ErroDominio("INVALIDO", "Registre abastecimento do veículo que está com você.");
  }
  if (d.fotoId && !(await db.arquivo.findFirst({ where: { id: d.fotoId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Foto não encontrada.");
  return db.abastecimento.create({ data: { ...d, empresaId: ctx.empresaId, tecnicoId: ctx.usuarioId, em: agora } });
}

const manutencao = z.object({
  veiculoId: z.string().min(1),
  tipo: z.enum(["REVISAO", "CORRETIVA", "AVARIA", "MULTA", "OUTRO"]),
  descricao: z.string().trim().min(3, "Descreva.").max(300),
  valorCentavos: z.number().int().min(0).max(100_000_000),
  km: z.number().int().min(0).max(5_000_000).optional(),
  em: z.date(),
});

export async function registrarManutencao(ctx: Contexto, e: z.input<typeof manutencao>) {
  exigirPerfil(ctx, ...CADASTRAM);
  const d = validar(manutencao, e);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.veiculo.findFirst({ where: { id: d.veiculoId }, select: { id: true } }))) throw naoEncontrado("Veículo");
  return db.manutencaoVeiculo.create({ data: { ...d, empresaId: ctx.empresaId, registradoPor: ctx.usuarioId } });
}

/** Custo por km por veículo no período (combustível + manutenção ÷ km rodados), comparado à média da frota. */
export async function custosFrota(ctx: Contexto, de: Date, ate: Date) {
  const db = dbDaEmpresa(ctx.empresaId);
  const [veiculos, usos, abast, manut] = await Promise.all([
    db.veiculo.findMany({ orderBy: { modelo: "asc" } }),
    db.usoVeiculo.findMany({ where: { inicio: { gte: de, lt: ate }, kmFim: { not: null } } }),
    db.abastecimento.findMany({ where: { em: { gte: de, lt: ate } } }),
    db.manutencaoVeiculo.findMany({ where: { em: { gte: de, lt: ate } } }),
  ]);
  const linhas = veiculos.map((v) => {
    const km = usos.filter((u) => u.veiculoId === v.id).reduce((t, u) => t + (u.kmFim! - u.kmInicio), 0);
    const combustivel = abast.filter((a) => a.veiculoId === v.id).reduce((t, a) => t + a.valorCentavos, 0);
    const manutencao = manut.filter((m) => m.veiculoId === v.id).reduce((t, m) => t + m.valorCentavos, 0);
    const custoCentavos = combustivel + manutencao;
    return { id: v.id, placa: v.placa, modelo: v.modelo, km, combustivelCentavos: combustivel, manutencaoCentavos: manutencao, custoCentavos, custoPorKmCentavos: km > 0 ? Math.round(custoCentavos / km) : null };
  });
  const kmTotal = linhas.reduce((t, l) => t + l.km, 0);
  const custoTotal = linhas.reduce((t, l) => t + l.custoCentavos, 0);
  const mediaPorKmCentavos = kmTotal > 0 ? Math.round(custoTotal / kmTotal) : null;
  return {
    mediaPorKmCentavos,
    veiculos: linhas.map((l) => ({ ...l, acimaDaMedia: Boolean(mediaPorKmCentavos && l.custoPorKmCentavos && l.custoPorKmCentavos > mediaPorKmCentavos) })),
  };
}

export async function listarVeiculos(ctx: Contexto) {
  const db = dbDaEmpresa(ctx.empresaId);
  const [veiculos, usos] = await Promise.all([db.veiculo.findMany({ orderBy: { modelo: "asc" } }), db.usoVeiculo.findMany({ where: { fim: null } })]);
  const nomes = Object.fromEntries((await db.usuario.findMany({ where: { id: { in: usos.map((u) => u.tecnicoId) } }, select: { id: true, nome: true } })).map((u) => [u.id, u.nome]));
  return veiculos.map((v) => {
    const uso = usos.find((u) => u.veiculoId === v.id);
    return { ...v, comTecnico: uso ? nomes[uso.tecnicoId] : null };
  });
}
