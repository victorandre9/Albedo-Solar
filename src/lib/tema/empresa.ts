import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { criarTema, TEMA_GREENSOL, type Estilo, type Tema } from "./tema";
import { COOKIE_ESTILO, lerPreferencia, resolverEstilo } from "./estilo";
import { lerTemaBase } from "./validacao";

/** Tema usado sem empresa identificada (login sem domínio próprio). */
export const TEMA_PADRAO = TEMA_GREENSOL;

function temaDe(json: unknown): Tema {
  if (!json) return TEMA_PADRAO;
  try {
    return criarTema(lerTemaBase(json));
  } catch (e) {
    console.error("Tema da empresa inválido; usando o padrão.", e);
    return TEMA_PADRAO;
  }
}

// Tema muda raramente: guarda em memória por instância (5 min) para não ir ao banco a cada tela.
const VALIDADE_MS = 5 * 60 * 1000;
const memoria = new Map<string, { valor: Tema | null; ate: number }>();

async function lembrar(chave: string, buscar: () => Promise<Tema | null>): Promise<Tema | null> {
  const agora = Date.now();
  const m = memoria.get(chave);
  if (m && m.ate > agora) return m.valor;
  const valor = await buscar();
  if (memoria.size > 500) memoria.clear();
  memoria.set(chave, { valor, ate: agora + VALIDADE_MS });
  return valor;
}

/**
 * Tema da empresa atual: pelo domínio próprio (white-label) ou pela sessão.
 * Sem banco configurado, cai no tema padrão. Uma busca por requisição.
 */
export const temaDaEmpresaAtual = cache(async (): Promise<Tema> => {
  if (!process.env.DATABASE_URL) return TEMA_PADRAO;
  try {
    const host = (await headers()).get("host")?.split(":")[0]?.trim().toLowerCase();
    if (host) {
      const porDominio = await lembrar(`d:${host}`, async () => {
        const e = await prisma.empresa.findUnique({ where: { dominio: host }, select: { tema: true } });
        return e ? temaDe(e.tema) : null;
      });
      if (porDominio) return porDominio;
    }
    const empresaId = (await auth())?.user?.empresaId;
    if (!empresaId) return TEMA_PADRAO;
    const tema = await lembrar(`e:${empresaId}`, async () => {
      const e = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { tema: true } });
      return temaDe(e?.tema);
    });
    return tema ?? TEMA_PADRAO;
  } catch (e) {
    unstable_rethrow(e);
    console.error("Falha ao carregar tema da empresa.", e);
    return TEMA_PADRAO;
  }
});

/** Esquece o tema guardado em memória (depois de a empresa mudar o tema ou o visual padrão). */
export function esquecerTemasEmMemoria() {
  memoria.clear();
}

/** Escolha de visual da pessoa neste aparelho (null = segue a empresa). */
export const preferenciaDeEstilo = cache(async (): Promise<Estilo | null> => {
  try {
    return lerPreferencia((await cookies()).get(COOKIE_ESTILO)?.value);
  } catch (e) {
    unstable_rethrow(e);
    return null;
  }
});

/** Visual desta tela: a escolha da pessoa ou, sem ela, o padrão da empresa. */
export const estiloAtual = cache(async (): Promise<Estilo> => {
  const [tema, pref] = await Promise.all([temaDaEmpresaAtual(), preferenciaDeEstilo()]);
  return resolverEstilo(pref, tema.estilo);
});
