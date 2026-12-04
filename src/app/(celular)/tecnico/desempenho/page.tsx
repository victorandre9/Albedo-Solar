import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { PainelTecnico } from "@/components/telas/PainelOperacao";
import { exigirApp } from "@/lib/acesso-celular";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { desempenhoTecnico } from "@/servicos/desempenho-operacao";

export const metadata: Metadata = { title: "Técnico · Minhas metas" };

export default async function MetasTecnico() {
  const ctx = await exigirApp("tecnico");
  const agora = new Date(agoraMs());
  const d = await desempenhoTecnico(ctx, hojeIso(agora).slice(0, 7), ctx.usuarioId, agora);
  return (
    <>
      <CabecalhoCelular linha={`${d.dias.decorridos} de ${d.dias.total} dias úteis`} titulo="Minhas metas" />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <PainelTecnico d={d} acabamento="vidro" base="/tecnico/detalhe" />
      </main>
    </>
  );
}
