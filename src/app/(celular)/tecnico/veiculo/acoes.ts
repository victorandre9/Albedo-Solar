"use server";

import { executar, numero, texto, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { checklistSaida, devolverVeiculo, itensChecklist, registrarAbastecimento } from "@/servicos/frota";
import { salvarArquivo } from "@/servicos/arquivos";

const R = ["/tecnico", "/tecnico/veiculo"];

export async function enviarChecklist(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  const veiculoId = texto(f, "veiculoId") ?? "";
  let resultado: { aprovado: boolean; falhas: string[] } | null = null;
  const r = await executar(
    async (ctx) => {
      const itens = await itensChecklist(ctx, "VEICULO_SAIDA");
      const respostas = itens.filter((i) => f.get(`r.${i.id}`) !== null).map((i) => ({ itemId: i.id, ok: f.get(`r.${i.id}`) === "ok", obs: texto(f, `o.${i.id}`) }));
      resultado = await checklistSaida(ctx, veiculoId, { km: numero(f, "km") ?? NaN, respostas });
    },
    { revalidar: R, dados: f },
  );
  if (r.erro || !resultado) return r;
  const res = resultado as { aprovado: boolean; falhas: string[] };
  return res.aprovado
    ? { ok: "Checklist aprovado. Boa viagem!", quando: Date.now() }
    : { erro: `Saída bloqueada: ${res.falhas.join(", ")}. Avise o responsável.`, quando: Date.now() };
}

export async function abastecer(_: EstadoAcao, f: FormData) {
  const foto = f.get("foto");
  return executar(
    async (ctx) => {
      let fotoId: string | undefined;
      if (foto instanceof File && foto.size > 0) {
        fotoId = (await salvarArquivo(ctx, { tipo: foto.type, dados: Buffer.from(await foto.arrayBuffer()) })).id;
      }
      await registrarAbastecimento(ctx, {
        veiculoId: texto(f, "veiculoId") ?? "",
        km: numero(f, "km") ?? NaN,
        litros: numero(f, "litros") ?? NaN,
        valorCentavos: lerReais(texto(f, "valor") ?? ""),
        fotoId,
      });
    },
    { revalidar: R, ok: "Abastecimento registrado.", dados: f },
  );
}

export async function devolver(_: EstadoAcao, f: FormData) {
  return executar((ctx) => devolverVeiculo(ctx, { km: numero(f, "km") ?? NaN }), { revalidar: R, ok: "Veículo devolvido.", dados: f });
}

