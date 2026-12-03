import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { FiltroMes, PainelEngenharia, nomeMes } from "@/components/telas/PainelOperacao";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { lerMes } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { painelEngenharia } from "@/servicos/desempenho-operacao";

export const metadata: Metadata = { title: "Desempenho da engenharia" };

export default async function Pagina({ searchParams }: PageProps<"/laudos/desempenho">) {
  const ctx = await exigirModulo("laudos");
  if (!temPerfil(ctx.perfis, "DONO", "ENGENHEIRO")) redirect("/laudos");
  const agora = new Date(agoraMs());
  const mes = lerMes((await searchParams).mes, agora);
  const p = await painelEngenharia(ctx, mes, agora);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Laudos e ART · ${nomeMes(mes)}`} titulo="Desempenho da engenharia" acoes={<FiltroMes acao="/laudos/desempenho" mes={mes} />} />
      <PainelEngenharia p={p} podeDefinir={temPerfil(ctx.perfis, "DONO")} />
    </>
  );
}
