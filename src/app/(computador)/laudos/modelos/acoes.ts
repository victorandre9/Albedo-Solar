"use server";

import { executar, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { salvarItemChecklist } from "@/servicos/frota";
import { TIPOS_LAUDO } from "@/servicos/laudos";

export async function itemModelo(_: EstadoAcao, f: FormData) {
  const tipo = TIPOS_LAUDO.find((t) => t.valor === texto(f, "tipo"))?.valor ?? "OUTRO";
  return executar(
    (ctx) => salvarItemChecklist(ctx, { id: texto(f, "id"), tipo: `LAUDO_${tipo}`, texto: textoCru(f, "texto") ?? "", critico: false, ativo: simNao(f, "ativo") ?? false }),
    { revalidar: ["/laudos/modelos"], ok: "Salvo.", dados: f },
  );
}
