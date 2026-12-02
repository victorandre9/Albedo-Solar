import { z } from "zod";
import { dbDaEmpresa } from "@/lib/db";
import { cnpjValido, cpfValido, normalizarDocumento } from "@/lib/documento";
import { exigirPerfil, type Contexto } from "./contexto";
import { conflito, ehViolacaoUnica, naoEncontrado, validar } from "./erros";

/** Quem pode cadastrar e editar clientes. Leitura: todo perfil com acesso ao módulo. */
const EDITAM = ["GESTOR_COMERCIAL", "VENDEDOR_INTERNO", "VENDEDOR_EXTERNO", "ATENDENTE", "ENGENHEIRO"] as const;

const opcional = (max: number) => z.string().trim().max(max).transform((v) => v || null).optional();
const numeroOpcional = z.number({ error: "Informe um número." }).nonnegative("Não pode ser negativo.").nullable().optional();

export const esquemaImovel = z.object({
  apelido: opcional(60),
  tipo: z.enum(["RESIDENCIA", "COMERCIO", "CONDOMINIO", "INDUSTRIA", "RURAL", "OUTRO"]).optional(),
  logradouro: z.string().trim().min(2, "Informe a rua.").max(120),
  numero: opcional(20),
  complemento: opcional(60),
  bairro: z.string().trim().min(2, "Informe o bairro.").max(60),
  cidade: z.string().trim().min(2, "Informe a cidade.").max(60),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF com 2 letras."),
  cep: z.string().transform(normalizarDocumento).pipe(z.string().regex(/^(\d{8})?$/, "CEP com 8 dígitos.")).transform((v) => v || null).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  tipoLigacao: z.enum(["MONOFASICA", "BIFASICA", "TRIFASICA"]).nullable().optional(),
  padraoEntrada: opcional(120),
  cargaInstaladaKw: numeroOpcional,
  quadro: opcional(200),
  temSpda: z.boolean().optional(),
  temSolar: z.boolean().optional(),
  potenciaSolarKwp: numeroOpcional,
  temCarregador: z.boolean().optional(),
  observacoes: opcional(2000),
});

const baseCliente = z.object({
  tipo: z.enum(["PF", "PJ"]),
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  documento: z.string().transform(normalizarDocumento).transform((v) => v || null).optional(),
  telefone: opcional(30),
  whatsapp: opcional(30),
  email: z.string().trim().toLowerCase().email("E-mail inválido.").or(z.literal("")).transform((v) => v || null).optional(),
  origem: z.enum(["WHATSAPP", "TELEFONE", "GOOGLE", "PAGINA_BAIRRO", "INDICACAO", "INSTAGRAM", "SITE", "OUTRO"]).nullable().optional(),
  observacoes: opcional(2000),
});

function conferirDocumento(d: { tipo?: "PF" | "PJ"; documento?: string | null }, ctx: z.RefinementCtx) {
  if (!d.documento) return;
  const ok = d.tipo === "PJ" ? cnpjValido(d.documento) : cpfValido(d.documento);
  if (!ok) ctx.addIssue({ code: "custom", path: ["documento"], message: d.tipo === "PJ" ? "CNPJ inválido." : "CPF inválido." });
}

const novoCliente = baseCliente.extend({ imovel: esquemaImovel.optional() }).superRefine(conferirDocumento);
const alteracaoCliente = baseCliente.partial().extend({ ativo: z.boolean().optional() });

function tratarConflito(e: unknown): never {
  if (ehViolacaoUnica(e)) throw conflito("Já existe cliente com este CPF/CNPJ.");
  throw e;
}

export async function criarCliente(ctx: Contexto, entrada: z.input<typeof novoCliente>) {
  exigirPerfil(ctx, ...EDITAM);
  const { imovel, ...dados } = validar(novoCliente, entrada);
  const db = dbDaEmpresa(ctx.empresaId);
  try {
    return await db.cliente.create({
      data: {
        ...dados,
        empresaId: ctx.empresaId,
        imoveis: imovel ? { create: { ...imovel, empresaId: ctx.empresaId } } : undefined,
      },
    });
  } catch (e) {
    tratarConflito(e);
  }
}

export async function atualizarCliente(ctx: Contexto, id: string, entrada: z.input<typeof alteracaoCliente>) {
  exigirPerfil(ctx, ...EDITAM);
  const db = dbDaEmpresa(ctx.empresaId);
  const atual = await db.cliente.findFirst({ where: { id }, select: { tipo: true } });
  if (!atual) throw naoEncontrado("Cliente");
  const dados = validar(
    alteracaoCliente.superRefine((d, c) => conferirDocumento({ tipo: d.tipo ?? atual.tipo, documento: d.documento }, c)),
    entrada,
  );
  try {
    return await db.cliente.update({ where: { id }, data: dados });
  } catch (e) {
    tratarConflito(e);
  }
}

export async function obterCliente(ctx: Contexto, id: string) {
  const c = await dbDaEmpresa(ctx.empresaId).cliente.findFirst({
    where: { id },
    include: { imoveis: { orderBy: { criadoEm: "asc" } } },
  });
  if (!c) throw naoEncontrado("Cliente");
  return c;
}

const POR_PAGINA = 30;

export async function buscarClientes(ctx: Contexto, { q, pagina = 1 }: { q?: string; pagina?: number }) {
  const termo = q?.trim();
  const digitos = termo?.replace(/\D/g, "");
  const where = termo
    ? {
        OR: [
          { nome: { contains: termo, mode: "insensitive" as const } },
          { email: { contains: termo, mode: "insensitive" as const } },
          ...(digitos && digitos.length >= 3
            ? [{ telefone: { contains: digitos } }, { whatsapp: { contains: digitos } }, { documento: { contains: digitos } }]
            : []),
          { telefone: { contains: termo } },
          { whatsapp: { contains: termo } },
          { imoveis: { some: { OR: [{ bairro: { contains: termo, mode: "insensitive" as const } }, { logradouro: { contains: termo, mode: "insensitive" as const } }] } } },
        ],
      }
    : {};
  const db = dbDaEmpresa(ctx.empresaId);
  const [itens, total] = await Promise.all([
    db.cliente.findMany({
      where,
      orderBy: { nome: "asc" },
      skip: (Math.max(1, pagina) - 1) * POR_PAGINA,
      take: POR_PAGINA,
      include: { imoveis: { select: { bairro: true }, take: 3 } },
    }),
    db.cliente.count({ where }),
  ]);
  return { itens, total, pagina, porPagina: POR_PAGINA };
}

export async function criarImovel(ctx: Contexto, clienteId: string, entrada: z.input<typeof esquemaImovel>) {
  exigirPerfil(ctx, ...EDITAM);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.cliente.findFirst({ where: { id: clienteId }, select: { id: true } }))) throw naoEncontrado("Cliente");
  const dados = validar(esquemaImovel, entrada);
  return db.imovel.create({ data: { ...dados, clienteId, empresaId: ctx.empresaId } });
}

export async function atualizarImovel(ctx: Contexto, id: string, entrada: z.input<ReturnType<typeof esquemaImovel.partial>>) {
  exigirPerfil(ctx, ...EDITAM);
  const db = dbDaEmpresa(ctx.empresaId);
  if (!(await db.imovel.findFirst({ where: { id }, select: { id: true } }))) throw naoEncontrado("Imóvel");
  const dados = validar(esquemaImovel.partial(), entrada);
  return db.imovel.update({ where: { id }, data: dados });
}

export async function obterImovel(ctx: Contexto, id: string) {
  const i = await dbDaEmpresa(ctx.empresaId).imovel.findFirst({ where: { id }, include: { cliente: { select: { id: true, nome: true } } } });
  if (!i) throw naoEncontrado("Imóvel");
  return i;
}
