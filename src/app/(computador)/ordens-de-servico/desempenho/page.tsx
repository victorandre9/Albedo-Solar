import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { FiltroMes, PainelEquipeTecnica, nomeMes } from "@/components/telas/PainelOperacao";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { lerMes } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { painelTecnicos } from "@/servicos/desempenho-operacao";
import { placar } from "@/servicos/placar";
import { PlacarArea } from "@/components/telas/PlacarMetas";

export const metadata: Metadata = { title: "Desempenho da equipe técnica" };

export default async function Pagina({ searchParams }: PageProps<"/ordens-de-servico/desempenho">) {
  const ctx = await exigirModulo("ordens-de-servico");
  if (!temPerfil(ctx.perfis, "DONO", "ENGENHEIRO")) redirect("/ordens-de-servico");
  const agora = new Date(agoraMs());
  const mes = lerMes((await searchParams).mes, agora);
  const [p, pl] = await Promise.all([painelTecnicos(ctx, mes, agora), placar(ctx, mes, ["OPERACAO", "DESPERDICIO"], agora)]);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Ordens de serviço · ${nomeMes(mes)}`} titulo="Desempenho da equipe técnica" acoes={<FiltroMes acao="/ordens-de-servico/desempenho" mes={mes} />} />
      <PainelEquipeTecnica p={p} podeDefinir={temPerfil(ctx.perfis, "DONO", "ENGENHEIRO")} />
      <PlacarArea p={pl} area="OPERACAO" link={false} />
      <PlacarArea p={pl} area="DESPERDICIO" link={false} />
    </>
  );
}
