"use server";

import { executar, numero, texto, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { copiarMetasGerais, definirMetasGerais, METAS_GERAIS } from "@/servicos/placar";

const REVALIDAR = ["/painel/executivo", "/painel/metas"];

/** Metas gerais do mês. Campo vazio mantém; zero remove. */
export async function salvarMetasGerais(_: EstadoAcao, f: FormData) {
  const valores = Object.fromEntries(
    METAS_GERAIS.map((g) => {
      if (g.unidade === "PCT") return [g.chave, numero(f, g.chave)];
      const t = texto(f, g.chave);
      return [g.chave, t === undefined ? undefined : lerReais(t)];
    }),
  );
  return executar((ctx) => definirMetasGerais(ctx, texto(f, "mes") ?? "", valores), { revalidar: REVALIDAR, ok: "Metas da empresa salvas.", dados: f });
}

export async function copiarGerais(_: EstadoAcao, f: FormData) {
  let n = 0;
  const r = await executar(async (ctx) => {
    n = await copiarMetasGerais(ctx, texto(f, "mes") ?? "");
  }, { revalidar: REVALIDAR });
  if (r.erro) return r;
  return { ...r, ok: n > 0 ? `${n} meta(s) copiada(s) do mês anterior.` : "Nenhuma meta nova para copiar." };
}
