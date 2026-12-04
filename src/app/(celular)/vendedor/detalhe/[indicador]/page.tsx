import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { DetalheIndicador } from "@/components/telas/DetalheIndicador";
import { nomeMes } from "@/components/telas/PainelOperacao";
import { exigirApp } from "@/lib/acesso-celular";
import { lerBuscaDetalhe } from "@/lib/detalhe";
import { agoraMs } from "@/lib/tempo";
import { ErroDominio } from "@/servicos/erros";
import { detalheIndicador } from "@/servicos/placar";

export const metadata: Metadata = { title: "De onde vem o número" };

/** Detalhe no celular: a pessoa vê só os próprios registros (o serviço garante). */
export default async function Pagina({ params, searchParams }: PageProps<"/vendedor/detalhe/[indicador]">) {
  const ctx = await exigirApp("vendedor");
  const agora = new Date(agoraMs());
  const { indicador } = await params;
  const b = lerBuscaDetalhe(await searchParams, agora);
  const d = await detalheIndicador(ctx, indicador.toUpperCase(), b.periodo, agora, b.filtro).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  return (
    <>
      <CabecalhoCelular linha={`De onde vem · ${b.mes ? nomeMes(b.mes) : b.rotulo}`} titulo={d.rotulo} />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <Link href="/vendedor/comissao" className="inline-flex min-h-11 items-center px-1 text-sm font-semibold underline">← Metas e comissão</Link>
        <DetalheIndicador d={d} perfis={ctx.perfis} nav={{ quando: b.quando, filtro: b.filtro, base: "/vendedor/detalhe" }} />
      </main>
    </>
  );
}
