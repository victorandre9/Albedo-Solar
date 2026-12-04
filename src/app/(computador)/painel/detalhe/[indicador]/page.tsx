import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { DetalheIndicador } from "@/components/telas/DetalheIndicador";
import { FiltroMes, nomeMes } from "@/components/telas/PainelOperacao";
import { obterContexto } from "@/lib/sessao";
import { rotaInicial } from "@/lib/permissoes";
import { lerBuscaDetalhe } from "@/lib/detalhe";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { ErroDominio } from "@/servicos/erros";
import { detalheIndicador } from "@/servicos/placar";

export const metadata: Metadata = { title: "De onde vem o número" };

/** Detalhe de um indicador: quem não pode ver recebe 404; técnico e vendedor veem só o que é deles. */
export default async function Pagina({ params, searchParams }: PageProps<"/painel/detalhe/[indicador]">) {
  const ctx = await obterContexto();
  const agora = new Date(agoraMs());
  const { indicador } = await params;
  const b = lerBuscaDetalhe(await searchParams, agora);
  const d = await detalheIndicador(ctx, indicador.toUpperCase(), b.periodo, agora, b.filtro).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  return (
    <>
      <CabecalhoPagina sobretitulo={`De onde vem o número · ${b.mes ? nomeMes(b.mes) : b.rotulo}`} titulo={d.rotulo}
        acoes={<FiltroMes acao={`/painel/detalhe/${indicador}`} mes={b.mes ?? hojeIso(agora).slice(0, 7)} manter={b.filtro} />} />
      <p className="-mt-2 text-sm">
        <Link href={rotaInicial(ctx.perfis)} className="inline-flex min-h-11 items-center font-semibold underline">← Voltar ao painel</Link>
        <span className="ml-2 text-texto-suave">Valores gerenciais; o fiscal fica no sistema da empresa.</span>
      </p>
      <DetalheIndicador d={d} perfis={ctx.perfis} nav={{ quando: b.quando, filtro: b.filtro, base: "/painel/detalhe" }} />
    </>
  );
}
