"use server";

import { executar, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { marcarPonto, pedirCorrecao, type Tipo } from "@/servicos/ponto";

const NOMES: Record<Tipo, string> = { ENTRADA: "Entrada", SAIDA_INTERVALO: "Saída para intervalo", VOLTA_INTERVALO: "Volta do intervalo", SAIDA: "Saída" };

export async function marcar(_: EstadoAcao, f: FormData) {
  const tipo = texto(f, "tipo") as Tipo | undefined;
  return executar(
    (ctx) => marcarPonto(ctx, { tipo, latitude: numero(f, "lat"), longitude: numero(f, "lng"), precisaoM: numero(f, "precisao") }),
    { revalidar: ["/tecnico/ponto"], ok: `${tipo ? NOMES[tipo] : "Marcação"} registrada.` },
  );
}

export async function pedir(_: EstadoAcao, f: FormData) {
  const dia = texto(f, "dia");
  const hora = texto(f, "hora");
  return executar(
    (ctx) => pedirCorrecao(ctx, {
      acao: "INCLUIR",
      tipo: (texto(f, "tipo") ?? "") as Tipo,
      em: dia && hora ? new Date(`${dia}T${hora}:00-03:00`) : new Date(NaN),
      justificativa: textoCru(f, "justificativa") ?? "",
    }),
    { revalidar: ["/tecnico/ponto"], ok: "Pedido enviado ao responsável.", dados: f },
  );
}
