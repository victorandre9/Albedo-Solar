"use server";

import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { obterContexto } from "@/lib/sessao";
import { aceitarChamado, cheguei, devolverChamado, registrarPosicao, resolverChamado } from "@/servicos/chamados";

const R = ["/tecnico", "/tecnico/chamado", "/atendimento"];

export async function acaoChamadoTecnico(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "aceitar") return aceitarChamado(ctx, id);
      if (acao === "devolver") return devolverChamado(ctx, id);
      if (acao === "resolver") return resolverChamado(ctx, id, textoCru(f, "solucao") ?? "", new Date(), texto(f, "semAssinatura"));
      if (acao === "cheguei") {
        const lat = numero(f, "lat");
        const lng = numero(f, "lng");
        return cheguei(ctx, id, lat !== undefined && lng !== undefined ? { lat, lng, precisao: numero(f, "precisao") } : null);
      }
    },
    { revalidar: R, ok: "Registrado.", dados: f },
  );
}

/** Ping de posição do app aberto (silencioso). */
export async function informarPosicao(lat: number, lng: number, precisao: number) {
  const ctx = await obterContexto();
  if (!ctx.perfis.includes("TECNICO")) return;
  await registrarPosicao(ctx, { lat, lng, precisao }).catch(() => undefined);
}
