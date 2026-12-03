"use server";

import { executar, lista, numero, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { decidirCorrecao, pedirCorrecao, type Tipo } from "@/servicos/ponto";
import { cadastrarTipoEpi, configurarPessoas, definirCustoHora, entregarEpi, registrarTreinamento } from "@/servicos/pessoas";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function decidir(_: EstadoAcao, f: FormData) {
  return executar((ctx) => decidirCorrecao(ctx, texto(f, "id") ?? "", texto(f, "decisao") === "aprovar"), { revalidar: ["/pessoas"], ok: "Decisão registrada." });
}

export async function acaoPessoa(_: EstadoAcao, f: FormData) {
  const usuarioId = texto(f, "usuarioId") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "treinamento")
        return void (await registrarTreinamento(ctx, {
          usuarioId, tipo: (texto(f, "tipo") ?? "") as "NR10", descricao: textoCru(f, "descricao"),
          realizadoEm: data(texto(f, "realizadoEm")) ?? new Date(NaN), validoAte: data(texto(f, "validoAte")), entidade: textoCru(f, "entidade"),
        }));
      if (acao === "epi") return void (await entregarEpi(ctx, { usuarioId, tipoEpiId: texto(f, "tipoEpiId") ?? "", quantidade: numero(f, "quantidade") ?? 1 }));
      if (acao === "custo") { const v = texto(f, "custo"); return definirCustoHora(ctx, usuarioId, v ? lerReais(v) : null); }
      if (acao === "incluir") {
        const dia = texto(f, "dia"), hora = texto(f, "hora");
        return void (await pedirCorrecao(ctx, { acao: "INCLUIR", usuarioId, tipo: (texto(f, "tipo") ?? "") as Tipo, em: dia && hora ? new Date(`${dia}T${hora}:00-03:00`) : new Date(NaN), justificativa: textoCru(f, "justificativa") ?? "" }));
      }
      if (acao === "anular") return void (await pedirCorrecao(ctx, { acao: "ANULAR", marcacaoId: texto(f, "marcacaoId") ?? "", justificativa: textoCru(f, "justificativa") ?? "" }));
    },
    { revalidar: ["/pessoas", `/pessoas/${usuarioId}`], ok: acao === "incluir" || acao === "anular" ? "Correção solicitada. A aprovação cabe a outro gestor." : "Salvo.", dados: f },
  );
}

export async function novoEpi(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) => cadastrarTipoEpi(ctx, { nome: textoCru(f, "nome") ?? "", ca: textoCru(f, "ca"), validadeCA: data(texto(f, "validadeCA")), trocaDias: numero(f, "trocaDias") }),
    { revalidar: ["/pessoas/epi"], ok: "EPI cadastrado.", dados: f },
  );
}

export async function salvarRegras(_: EstadoAcao, f: FormData) {
  const h = numero(f, "jornadaHoras");
  return executar(
    (ctx) => configurarPessoas(ctx, {
      jornadaDiariaMin: h === undefined ? NaN : Math.round(h * 60),
      percHoraExtra: numero(f, "percHoraExtra") ?? NaN,
      treinamentosEscala: lista(f, "treinamentosEscala") as ("NR10" | "NR35")[],
    }),
    { revalidar: ["/pessoas/regras", "/pessoas"], ok: "Regras salvas.", dados: f },
  );
}
