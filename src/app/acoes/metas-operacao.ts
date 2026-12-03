"use server";

import { executar, numero, texto, type EstadoAcao } from "@/lib/acao";
import { definirMetaOperacao } from "@/servicos/desempenho-operacao";

/** Meta do mês de um técnico (OS concluídas) ou engenheiro (laudos). Zero remove. */
export async function salvarMetaOperacao(_: EstadoAcao, f: FormData) {
  return executar((ctx) => definirMetaOperacao(ctx, texto(f, "mes") ?? "", texto(f, "usuarioId") ?? "", numero(f, "valor") ?? NaN), {
    revalidar: ["/ordens-de-servico/desempenho", "/laudos/desempenho", "/tecnico", "/tecnico/desempenho"],
    ok: "Meta salva.",
    dados: f,
  });
}
