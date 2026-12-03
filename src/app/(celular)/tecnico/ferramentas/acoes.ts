"use server";

import { executar, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { devolverFerramenta, retirarFerramenta } from "@/servicos/ferramentas";

export async function acaoCautela(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const acao = texto(f, "acao");
  return executar(
    (ctx) => acao === "retirar"
      ? retirarFerramenta(ctx, id, {})
      : devolverFerramenta(ctx, id, { estado: (texto(f, "estado") ?? "") as "BOM", ocorrencia: textoCru(f, "ocorrencia") }),
    { revalidar: ["/tecnico/mais", `/tecnico/ferramentas/${id}`, "/ferramentas"], ok: acao === "retirar" ? "Retirada registrada. A ferramenta está sob sua responsabilidade." : "Devolução registrada.", dados: f },
  );
}
