"use server";

import { executar, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { alterarEstado, cadastrarFerramenta, devolverFerramenta, registrarCalibracao } from "@/servicos/ferramentas";

const data = (d?: string) => (d ? new Date(`${d}T12:00:00-03:00`) : undefined);

export async function novaFerramenta(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) => cadastrarFerramenta(ctx, {
      nome: textoCru(f, "nome") ?? "",
      tipo: (texto(f, "tipo") ?? "FERRAMENTA") as "FERRAMENTA",
      numeroSerie: textoCru(f, "numeroSerie"),
      calibravel: simNao(f, "calibravel") ?? false,
      observacoes: textoCru(f, "observacoes"),
    }),
    { revalidar: ["/ferramentas"], ok: "Cadastrada. Imprima a etiqueta em Etiquetas QR.", dados: f },
  );
}

export async function acaoFerramenta(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    async (ctx) => {
      if (acao === "estado") return alterarEstado(ctx, id, (texto(f, "estado") ?? "") as "BOM");
      if (acao === "receber") return devolverFerramenta(ctx, id, { estado: (texto(f, "estado") ?? "") as "BOM", ocorrencia: textoCru(f, "ocorrencia") });
      if (acao === "calibrar")
        return registrarCalibracao(ctx, id, {
          em: data(texto(f, "em")) ?? new Date(NaN),
          validaAte: data(texto(f, "validaAte")) ?? new Date(NaN),
          certificado: textoCru(f, "certificado"),
          laboratorio: textoCru(f, "laboratorio"),
        });
    },
    { revalidar: ["/ferramentas", `/ferramentas/${id}`], ok: "Salvo.", dados: f },
  );
}
