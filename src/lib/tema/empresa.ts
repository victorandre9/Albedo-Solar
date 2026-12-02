import "server-only";
import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { criarTema, TEMA_GREENSOL, type Tema } from "./tema";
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

/**
 * Tema da empresa atual: pelo domínio próprio (white-label) ou pela sessão.
 * Sem banco configurado, cai no tema padrão.
 */
export async function temaDaEmpresaAtual(): Promise<Tema> {
  if (!process.env.DATABASE_URL) return TEMA_PADRAO;
  try {
    const host = (await headers()).get("host")?.split(":")[0]?.trim().toLowerCase();
    if (host) {
      const porDominio = await prisma.empresa.findUnique({ where: { dominio: host }, select: { tema: true } });
      if (porDominio) return temaDe(porDominio.tema);
    }
    const empresaId = (await auth())?.user?.empresaId;
    if (!empresaId) return TEMA_PADRAO;
    const e = await prisma.empresa.findUnique({ where: { id: empresaId }, select: { tema: true } });
    return temaDe(e?.tema);
  } catch (e) {
    unstable_rethrow(e);
    console.error("Falha ao carregar tema da empresa.", e);
    return TEMA_PADRAO;
  }
}
