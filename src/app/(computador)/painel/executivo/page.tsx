import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { AbasPainel, PainelExecutivo } from "@/components/telas/PainelExecutivo";
import { DecidaHoje, RaioXComercial, RaioXEngenharia, RaioXOperacao, RaioXPessoas } from "@/components/telas/PainelDiretoria";
import { MetasFiltradas, PlacarArea, ResumoPlacar, SITUACOES_PLACAR, type SituacaoPlacar } from "@/components/telas/PlacarMetas";
import { FiltroMes, nomeMes } from "@/components/telas/PainelOperacao";
import { exigirModulo } from "@/lib/sessao";
import { podeAcessarModulo, temPerfil } from "@/lib/permissoes";
import { lerMes } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { pessoasEFrota, visaoExecutiva } from "@/servicos/diretoria";
import { painelComercial } from "@/servicos/desempenho";
import { painelAtendimento, painelEngenharia, painelTecnicos } from "@/servicos/desempenho-operacao";
import { decidaHoje } from "@/servicos/indicadores";
import { placar } from "@/servicos/placar";

export const metadata: Metadata = { title: "Visão executiva" };

export default async function Pagina({ searchParams }: PageProps<"/painel/executivo">) {
  const ctx = await exigirModulo("painel");
  if (!temPerfil(ctx.perfis, "DONO", "FINANCEIRO")) redirect("/painel");
  const agora = new Date(agoraMs());
  const sp = await searchParams;
  const mes = lerMes(sp.mes, agora);
  const situacao = SITUACOES_PLACAR.find((s) => s === sp.situacao) as SituacaoPlacar | undefined;
  const base = `/painel/executivo?mes=${mes}`;
  const dono = ctx.perfis.includes("DONO");
  const [v, p, extra] = await Promise.all([
    visaoExecutiva(ctx, mes, agora),
    placar(ctx, mes, undefined, agora),
    dono
      ? Promise.all([painelComercial(ctx, mes, agora), painelTecnicos(ctx, mes, agora), painelAtendimento(ctx, mes, agora), painelEngenharia(ctx, mes, agora), pessoasEFrota(ctx, agora), decidaHoje(ctx, agora)])
      : null,
  ]);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Diretoria · ${nomeMes(mes)}`} titulo={dono ? "Gestão da empresa" : "Visão executiva"} acoes={<FiltroMes acao="/painel/executivo" mes={mes} />} />
      <AbasPainel atual="/painel/executivo" perfis={ctx.perfis} />
      <ResumoPlacar p={p} href={base} situacao={situacao} />
      {situacao && <MetasFiltradas p={p} situacao={situacao} limpar={base} />}
      {extra && <DecidaHoje itens={extra[5]} />}
      <PainelExecutivo v={v} perfis={ctx.perfis} />
      {p.areas.map((a) => <PlacarArea key={a} p={p} area={a} link={a !== "DESPERDICIO" || podeAcessarModulo(ctx.perfis, "frota")} linkFerramentas={podeAcessarModulo(ctx.perfis, "ferramentas")} />)}
      {extra && (
        <>
          <h2 className="font-titulo text-lg font-extrabold tracking-tight">Raio-x das áreas</h2>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <RaioXComercial c={extra[0]} mes={mes} />
            <RaioXOperacao t={extra[1]} a={extra[2]} mes={mes} />
            <RaioXEngenharia e={extra[3]} mes={mes} />
            <RaioXPessoas p={extra[4]} />
          </div>
        </>
      )}
      <p className="text-sm text-texto-suave">
        {dono ? <>Metas gerais (receita, margem e tetos de custo e desperdício) em <Link className="font-semibold text-texto underline" href={`/painel/metas?mes=${mes}`}>Metas da empresa</Link>. </> : null}
        Metas de vendedores, técnicos e engenheiros somam a meta da equipe. Valores gerenciais; o fiscal fica no sistema da empresa.
      </p>
    </>
  );
}
