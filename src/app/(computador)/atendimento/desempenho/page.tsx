import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { FiltroMes, PainelAtendimento, nomeMes } from "@/components/telas/PainelOperacao";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { lerMes } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { painelAtendimento } from "@/servicos/desempenho-operacao";

export const metadata: Metadata = { title: "Desempenho do atendimento" };

export default async function Pagina({ searchParams }: PageProps<"/atendimento/desempenho">) {
  const ctx = await exigirModulo("atendimento");
  if (!temPerfil(ctx.perfis, "DONO", "ATENDENTE", "ENGENHEIRO")) redirect("/atendimento");
  const agora = new Date(agoraMs());
  const mes = lerMes((await searchParams).mes, agora);
  const p = await painelAtendimento(ctx, mes, agora);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Atendimento 24h · ${nomeMes(mes)}`} titulo="Desempenho do atendimento" acoes={<FiltroMes acao="/atendimento/desempenho" mes={mes} />} />
      <PainelAtendimento p={p} />
    </>
  );
}
