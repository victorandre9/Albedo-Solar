import { z } from "zod";
import { dbDaEmpresa, prisma } from "@/lib/db";
import { somarPrazo } from "@/lib/prazos";
import { exigirPerfil, type Contexto } from "./contexto";
import { ErroDominio, naoEncontrado, validar } from "./erros";
import { criarOSInterna } from "./ordens";

const GEREM = ["GESTOR_COMERCIAL", "FINANCEIRO"] as const;
const DIA = 86_400_000;
/** Visitas atrasadas há mais que isto não viram OS (só avançam): evita enxurrada de OS antigas. */
const ATRASO_MAXIMO_DIAS = 30;

const BRT = 3 * 3_600_000;
const partesBrt = (d: Date) => { const l = new Date(d.getTime() - BRT); return { a: l.getUTCFullYear(), m: l.getUTCMonth(), dia: l.getUTCDate() }; };

/** Próxima visita: mesmo dia do mês (âncora) após N meses, no horário de Brasília; dia 31 vira o último dia do mês curto. */
export function proximaVisitaApos(visita: Date, meses: number, diaAncora: number): Date {
  const { a, m } = partesBrt(visita);
  const l = new Date(visita.getTime() - BRT);
  const ultimo = new Date(Date.UTC(a, m + meses + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m + meses, Math.min(diaAncora, ultimo), l.getUTCHours(), l.getUTCMinutes()) + BRT);
}

export const INTERVALOS = [
  { valor: 1, rotulo: "Mensal" },
  { valor: 2, rotulo: "Bimestral" },
  { valor: 3, rotulo: "Trimestral" },
  { valor: 6, rotulo: "Semestral" },
  { valor: 12, rotulo: "Anual" },
] as const;
export const rotuloIntervalo = (n: number) => INTERVALOS.find((i) => i.valor === n)?.rotulo ?? `A cada ${n} meses`;

const novo = z.object({
  clienteId: z.string().min(1, "Escolha o cliente."),
  imovelId: z.string().min(1).optional(),
  linhaId: z.string().min(1).optional(),
  titulo: z.string().trim().min(3, "Dê um nome ao contrato.").max(120),
  escopo: z.string().trim().min(5, "Descreva o que se faz em cada visita.").max(4000),
  valorMensalCentavos: z.number().int().min(0).max(1_000_000_000),
  intervaloMeses: z.number().int().refine((n) => INTERVALOS.some((i) => i.valor === n), "Periodicidade inválida."),
  duracaoVisitaMin: z.number().int().min(15).max(24 * 60).optional(),
  tecnicoId: z.string().min(1).optional(),
  inicio: z.date(),
  fim: z.date().optional(),
  primeiraVisita: z.date().optional(),
});

export async function criarContrato(ctx: Contexto, e: z.input<typeof novo>) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(novo, e);
  if (d.fim && d.fim <= d.inicio) throw new ErroDominio("INVALIDO", "O fim precisa ser depois do início.", { fim: "Depois do início." });
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { id: d.clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  if (d.imovelId && !(await db.imovel.findFirst({ where: { id: d.imovelId, clienteId: d.clienteId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Imóvel não é deste cliente.");
  if (d.linhaId && !(await db.linhaServico.findFirst({ where: { id: d.linhaId }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Linha inválida.");
  if (d.tecnicoId && !(await db.usuario.findFirst({ where: { id: d.tecnicoId, ativo: true, perfis: { has: "TECNICO" } }, select: { id: true } }))) throw new ErroDominio("INVALIDO", "Escolha um técnico ativo.", { tecnicoId: "Escolha um técnico ativo." });
  const { primeiraVisita, ...dados } = d;
  const imovelId = d.imovelId ?? (await db.imovel.findFirst({ where: { clienteId: d.clienteId }, orderBy: { criadoEm: "asc" }, select: { id: true } }))?.id;
  return prisma.$transaction(async (tx) => {
    const { proximoNumeroContrato } = await tx.empresa.update({ where: { id: ctx.empresaId }, data: { proximoNumeroContrato: { increment: 1 } }, select: { proximoNumeroContrato: true } });
    return tx.contrato.create({
      data: { ...dados, imovelId, empresaId: ctx.empresaId, numero: proximoNumeroContrato - 1, proximaVisita: primeiraVisita ?? d.inicio, diaVisita: partesBrt(primeiraVisita ?? d.inicio).dia, criadoPorId: ctx.usuarioId },
    });
  });
}

/**
 * Cria as OS das visitas programadas que entram na janela de antecedência (prazo configurável).
 * Idempotente: cada visita só avança uma vez (guarda pela data da próxima visita).
 */
export async function gerarOsDevidas(ctx: Pick<Contexto, "empresaId"> & { usuarioId?: string }, agora = new Date()) {
  const db = dbDaEmpresa(ctx.empresaId);
  const pz = await db.prazo.findFirst({ where: { chave: "contrato.os.antecedencia" } });
  const limite = somarPrazo(agora, pz ?? { valor: 7, unidade: "DIAS" });
  const devidos = await db.contrato.findMany({ where: { status: "ATIVO", proximaVisita: { lte: limite } }, orderBy: { proximaVisita: "asc" }, take: 200 });
  let criadas = 0;
  for (const c of devidos) {
    let visita = c.proximaVisita;
    for (let i = 0; i < 60 && visita <= limite; i++) {
      if (c.fim && visita > c.fim) {
        await db.contrato.updateMany({ where: { id: c.id, status: "ATIVO" }, data: { status: "ENCERRADO", encerradoEm: c.fim, motivo: "Fim da vigência" } });
        break;
      }
      const seguinte = proximaVisitaApos(visita, c.intervaloMeses, c.diaVisita);
      const criou = await prisma.$transaction(async (tx) => {
        const r = await tx.contrato.updateMany({ where: { id: c.id, empresaId: ctx.empresaId, status: "ATIVO", proximaVisita: visita }, data: { proximaVisita: seguinte } });
        if (r.count === 0) return null; // outro pedido já tratou esta visita
        if (visita.getTime() < agora.getTime() - ATRASO_MAXIMO_DIAS * DIA) return false;
        await criarOSInterna(tx, ctx.empresaId, {
          tipo: "MANUTENCAO", titulo: `Contrato nº ${c.numero}: ${c.titulo}`.slice(0, 120), descricao: c.escopo,
          clienteId: c.clienteId, imovelId: c.imovelId ?? undefined, linhaId: c.linhaId ?? undefined, tecnicoId: c.tecnicoId ?? undefined,
          agendadaPara: visita, duracaoMin: c.duracaoVisitaMin, contratoId: c.id, criadoPorId: ctx.usuarioId ?? c.criadoPorId,
        });
        return true;
      });
      if (criou === null) break;
      if (criou) criadas++;
      visita = seguinte;
    }
  }
  return criadas;
}

const mudanca = z.object({ status: z.enum(["ATIVO", "SUSPENSO", "ENCERRADO"]), motivo: z.string().trim().max(300).optional() });

export async function mudarStatusContrato(ctx: Contexto, id: string, e: z.input<typeof mudanca>, agora = new Date()) {
  exigirPerfil(ctx, ...GEREM);
  const d = validar(mudanca, e);
  if (d.status !== "ATIVO" && !d.motivo) throw new ErroDominio("INVALIDO", "Informe o motivo.", { motivo: "Informe o motivo." });
  const db = dbDaEmpresa(ctx.empresaId);
  const c = await db.contrato.findFirst({ where: { id } });
  if (!c) throw naoEncontrado("Contrato");
  const permitido = d.status === "ATIVO" ? c.status === "SUSPENSO" : d.status === "SUSPENSO" ? c.status === "ATIVO" : c.status !== "ENCERRADO";
  if (!permitido) throw new ErroDominio("INVALIDO", "Contrato não está num estado que permita isso.");
  // Suspensão guarda o intervalo: meses suspensos não somam receita, os anteriores continuam valendo.
  const pausas = [...(c.pausas as { de: string; ate: string }[])];
  if (c.status === "SUSPENSO" && c.suspensoEm) pausas.push({ de: c.suspensoEm.toISOString(), ate: agora.toISOString() });
  const r = await db.contrato.updateMany({
    where: { id, status: c.status },
    data: {
      status: d.status, motivo: d.motivo ?? null, pausas,
      suspensoEm: d.status === "SUSPENSO" ? agora : null,
      encerradoEm: d.status === "ENCERRADO" ? agora : null,
    },
  });
  if (r.count === 0) throw new ErroDominio("CONFLITO", "O contrato foi alterado há pouco. Confira e tente novamente.");
}

export async function listarContratos(ctx: Contexto, f: { status?: "ATIVO" | "SUSPENSO" | "ENCERRADO" } = {}) {
  const db = dbDaEmpresa(ctx.empresaId);
  const lista = await db.contrato.findMany({ where: f.status ? { status: f.status } : { status: { not: "ENCERRADO" } }, orderBy: [{ status: "asc" }, { proximaVisita: "asc" }], take: 300 });
  const clientes = await db.cliente.findMany({ where: { id: { in: [...new Set(lista.map((c) => c.clienteId))] } }, select: { id: true, nome: true } });
  return lista.map((c) => ({ ...c, cliente: clientes.find((x) => x.id === c.clienteId)?.nome ?? "—" }));
}

export async function obterContrato(ctx: Contexto, id: string) {
  const db = dbDaEmpresa(ctx.empresaId);
  const c = await db.contrato.findFirst({ where: { id } });
  if (!c) throw naoEncontrado("Contrato");
  const [cliente, imovel, tecnico, ordens] = await Promise.all([
    db.cliente.findFirst({ where: { id: c.clienteId }, select: { id: true, nome: true, telefone: true } }),
    c.imovelId ? db.imovel.findFirst({ where: { id: c.imovelId } }) : null,
    c.tecnicoId ? db.usuario.findFirst({ where: { id: c.tecnicoId }, select: { nome: true } }) : null,
    db.ordemServico.findMany({ where: { contratoId: c.id }, orderBy: { agendadaPara: "desc" }, take: 50, select: { id: true, numero: true, status: true, agendadaPara: true, concluidaEm: true } }),
  ]);
  return { ...c, cliente, imovel, tecnico: tecnico?.nome ?? null, ordens };
}

/** Meses (início de cada mês, horário de Brasília) que se sobrepõem a [de, ate). */
export function mesesNoPeriodo(de: Date, ate: Date): { ini: Date; fim: Date }[] {
  const meses: { ini: Date; fim: Date }[] = [];
  const local = new Date(de.getTime() - 3 * 3_600_000);
  let a = local.getUTCFullYear();
  let m = local.getUTCMonth();
  for (let i = 0; i < 400; i++) {
    const ini = new Date(Date.UTC(a, m, 1, 3));
    if (ini >= ate) break;
    const fim = new Date(Date.UTC(a, m + 1, 1, 3));
    meses.push({ ini, fim });
    m++;
    if (m === 12) { m = 0; a++; }
  }
  return meses;
}

/**
 * Receita gerencial dos contratos: valor mensal por mês de vigência dentro do período.
 * Conta cada mês que começa dentro do período e em que o contrato estava vigente e não suspenso.
 */
export async function receitaContratos(empresaId: string, de: Date, ate: Date) {
  const db = dbDaEmpresa(empresaId);
  const contratos = await db.contrato.findMany({ where: { inicio: { lt: ate }, OR: [{ encerradoEm: null }, { encerradoEm: { gt: de } }] } });
  const meses = mesesNoPeriodo(de, ate);
  return contratos.flatMap((c) => {
    const termino = c.encerradoEm ?? c.fim;
    const pausas = (c.pausas as { de: string; ate: string }[]).map((p) => ({ de: new Date(p.de), ate: new Date(p.ate) }));
    if (c.suspensoEm) pausas.push({ de: c.suspensoEm, ate: new Date(8.64e15) });
    return meses
      .filter((m) => m.ini >= de && c.inicio < m.fim && (!termino || termino > m.ini))
      .filter((m) => !pausas.some((p) => p.de <= m.ini && p.ate > m.ini))
      .map((m) => ({ contrato: c, mes: m.ini }));
  });
}
