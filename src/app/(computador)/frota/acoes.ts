"use server";

import { executar, numero, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { lerReais } from "@/lib/dinheiro";
import { atualizarVeiculo, cadastrarVeiculo, liberarVeiculo, registrarManutencao, salvarItemChecklist } from "@/servicos/frota";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novoVeiculo(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      cadastrarVeiculo(ctx, {
        placa: textoCru(f, "placa") ?? "",
        modelo: textoCru(f, "modelo") ?? "",
        ano: numero(f, "ano"),
        kmAtual: numero(f, "kmAtual") ?? 0,
        vencimentoLicenciamento: data(texto(f, "vencimentoLicenciamento")),
        vencimentoSeguro: data(texto(f, "vencimentoSeguro")),
        proximaRevisaoKm: numero(f, "proximaRevisaoKm"),
      }),
    { revalidar: ["/frota"], ok: "Veículo cadastrado.", dados: f },
  );
}

export async function acaoVeiculo(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "liberar") return liberarVeiculo(ctx, id, textoCru(f, "motivo") ?? "");
      if (acao === "situacao") return atualizarVeiculo(ctx, id, { situacao: texto(f, "situacao") as "ATIVO", proximaRevisaoKm: numero(f, "proximaRevisaoKm"), vencimentoLicenciamento: data(texto(f, "vencimentoLicenciamento")), vencimentoSeguro: data(texto(f, "vencimentoSeguro")) });
      if (acao === "manutencao")
        return registrarManutencao(ctx, {
          veiculoId: id,
          tipo: (texto(f, "tipo") ?? "OUTRO") as "OUTRO",
          descricao: textoCru(f, "descricao") ?? "",
          valorCentavos: lerReais(texto(f, "valor") ?? ""),
          km: numero(f, "km"),
          em: data(texto(f, "em")) ?? new Date(),
        });
    },
    { revalidar: ["/frota", `/frota/${id}`], ok: "Salvo.", dados: f },
  );
}

export async function itemChecklist(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) => salvarItemChecklist(ctx, { id: texto(f, "id"), tipo: "VEICULO_SAIDA", texto: textoCru(f, "texto") ?? "", critico: simNao(f, "critico") ?? false, ativo: simNao(f, "ativo") ?? true }),
    { revalidar: ["/frota/checklist"], ok: "Item salvo.", dados: f },
  );
}
