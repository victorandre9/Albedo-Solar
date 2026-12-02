"use server";

import { redirect } from "next/navigation";
import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { agendarVisita, cancelarVisita, concluirVisita, fazerCheckin, novoNegocioRapido } from "@/servicos/visitas";

const R = ["/vendedor", "/vendedor/clientes"];

export async function checkin(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) => fazerCheckin(ctx, texto(f, "id") ?? "", { lat: numero(f, "lat") ?? NaN, lng: numero(f, "lng") ?? NaN, precisao: numero(f, "precisao") }),
    { revalidar: R, ok: "Check-in feito." },
  );
}

export async function concluir(_: EstadoAcao, f: FormData) {
  return executar((ctx) => concluirVisita(ctx, texto(f, "id") ?? "", textoCru(f, "resultado") ?? ""), { revalidar: R, ok: "Visita concluída.", dados: f });
}

export async function cancelar(_: EstadoAcao, f: FormData) {
  return executar((ctx) => cancelarVisita(ctx, texto(f, "id") ?? ""), { revalidar: R, ok: "Visita cancelada." });
}

export async function agendar(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  const dia = texto(f, "dia");
  const hora = texto(f, "hora");
  const r = await executar(
    (ctx) =>
      agendarVisita(ctx, {
        clienteId: texto(f, "clienteId") ?? "",
        agendadaPara: dia && hora ? new Date(`${dia}T${hora}:00-03:00`) : (undefined as unknown as Date),
        objetivo: textoCru(f, "objetivo") ?? "",
      }),
    { revalidar: R, dados: f },
  );
  if (r.erro) return r;
  redirect("/vendedor");
}

export async function negocioRapido(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let clienteId = "";
  const r = await executar(
    async (ctx) => {
      clienteId = (
        await novoNegocioRapido(ctx, { nome: textoCru(f, "nome") ?? "", whatsapp: texto(f, "whatsapp"), bairro: texto(f, "bairro"), linhaId: texto(f, "linhaId"), mensagem: texto(f, "mensagem") })
      ).cliente.id;
    },
    { revalidar: R, dados: f },
  );
  if (r.erro) return r;
  redirect(`/vendedor/agendar?clienteId=${clienteId}&novo=1`);
}
