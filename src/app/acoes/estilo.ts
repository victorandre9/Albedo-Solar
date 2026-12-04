"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { executar, texto, type EstadoAcao } from "@/lib/acao";
import { COOKIE_ESTILO, lerPreferencia } from "@/lib/tema/estilo";
import { esquecerTemasEmMemoria } from "@/lib/tema/empresa";
import { definirEstiloEmpresa } from "@/servicos/configuracao";
import type { Estilo } from "@/lib/tema/tema";

const UM_ANO = 60 * 60 * 24 * 365;

/** Visual escolhido pela pessoa neste aparelho. "empresa" volta ao padrão da empresa. */
export async function escolherEstilo(f: FormData) {
  const valor = f.get("estilo");
  const jar = await cookies();
  const estilo = lerPreferencia(typeof valor === "string" ? valor : null);
  if (estilo) {
    jar.set(COOKIE_ESTILO, estilo, { path: "/", maxAge: UM_ANO, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  } else if (valor === "empresa") {
    jar.delete(COOKIE_ESTILO);
  }
  revalidatePath("/", "layout");
}

/** Visual padrão da empresa (só o dono). */
export async function salvarEstiloEmpresa(_: EstadoAcao, f: FormData) {
  const r = await executar((ctx) => definirEstiloEmpresa(ctx, (texto(f, "estilo") ?? "") as Estilo), { ok: "Visual padrão salvo." });
  if (r.ok) {
    esquecerTemasEmMemoria();
    revalidatePath("/", "layout");
  }
  return r;
}
