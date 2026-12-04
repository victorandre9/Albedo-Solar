import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { exigirModulo } from "@/lib/sessao";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { FAIXAS_ATRASO, inadimplencia } from "@/servicos/financeiro";

export const metadata: Metadata = { title: "Inadimplência" };

const um = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

/** Contas a receber vencidas por faixa de atraso e por cliente (gerencial; a cobrança fiscal fica no sistema da empresa). */
export default async function Inadimplencia({ searchParams }: PageProps<"/financeiro/inadimplencia">) {
  const ctx = await exigirModulo("financeiro");
  const sp = await searchParams;
  const r = await inadimplencia(ctx, new Date(agoraMs()));
  const faixa = FAIXAS_ATRASO.find((f) => f.chave === um(sp.faixa))?.chave;
  const cliente = um(sp.cliente)?.slice(0, 120);
  const link = (f: { faixa?: string; cliente?: string }) => {
    const q = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => Boolean(e[1])));
    return `/financeiro/inadimplencia${q.size ? `?${q}` : ""}`;
  };
  const itens = r.itens.filter((i) => (!faixa || i.faixa === faixa) && (!cliente || i.cliente === cliente));
  const tomFaixa = (k: string) => (k === "1-30" ? "destaque" : "perigo") as "destaque" | "perigo";
  return (
    <>
      <CabecalhoPagina sobretitulo="Financeiro gerencial" titulo="Inadimplência" />
      <p className="-mt-2 text-sm">
        <Link href="/financeiro" className="inline-flex min-h-11 items-center font-semibold underline">← Voltar ao financeiro</Link>
        <span className="ml-2 text-texto-suave">Contas a receber vencidas e não baixadas. Total {formatarCentavos(r.totalCentavos)}.</span>
      </p>
      <section aria-label="Por faixa de atraso" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {r.faixas.map((f) => (
          <Indicador key={f.chave} href={link({ faixa: f.chave === faixa ? undefined : f.chave, cliente })} rotulo={`${f.rotulo}${f.chave === faixa ? " (filtrando)" : ""}`}
            valor={formatarCentavos(f.valorCentavos)} detalhe={`${f.quantidade} conta(s)`} tom={f.quantidade ? tomFaixa(f.chave) : undefined} />
        ))}
      </section>
      {(faixa || cliente) && (
        <ul aria-label="Filtros" className="flex flex-wrap gap-2">
          {faixa && <li><Link href={link({ cliente })} aria-label="Tirar o filtro de faixa" className="fundo-primaria-suave inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primaria-texto">{FAIXAS_ATRASO.find((f) => f.chave === faixa)!.rotulo} <span aria-hidden="true">×</span></Link></li>}
          {cliente && <li><Link href={link({ faixa })} aria-label="Tirar o filtro de cliente" className="fundo-primaria-suave inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primaria-texto">{cliente} <span aria-hidden="true">×</span></Link></li>}
        </ul>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo={`Por cliente (${r.porCliente.length})`} idTitulo="por-cliente" className="xl:col-span-2">
          {r.porCliente.length === 0 ? <p className="text-texto-suave">Nenhuma conta vencida. Tudo em dia.</p> : (
            <ul className="divide-y divide-borda">
              {r.porCliente.map((c) => (
                <li key={c.nome} className="relative flex items-center justify-between gap-3 py-2.5 text-sm hover:bg-fundo">
                  <span className="min-w-0">
                    <Link prefetch={false} href={link({ faixa, cliente: c.nome })} className="font-semibold after:absolute after:inset-0">{c.nome}</Link>
                    <span className="block text-xs text-texto-suave">{c.quantidade} conta(s) · maior atraso {c.maiorAtrasoDias} dia(s)</span>
                  </span>
                  <span className="numeros shrink-0 font-bold">{formatarCentavos(c.valorCentavos)}</span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo={`Contas vencidas (${itens.length})`} idTitulo="contas" className="xl:col-span-3">
          {itens.length === 0 ? <p className="text-texto-suave">Nada neste filtro.</p> : (
            <ul className="divide-y divide-borda">
              {itens.slice(0, 400).map((i) => (
                <li key={i.id} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 py-2.5 text-sm">
                  <span className="min-w-0 font-semibold">{i.descricao}{i.referencia && <span className="ml-1.5 text-xs font-normal text-texto-suave">{i.referencia}</span>}</span>
                  <span className="numeros text-right font-bold">{formatarCentavos(i.valorCentavos)}</span>
                  <span className="min-w-0 truncate text-xs text-texto-suave">{i.clienteId ? <Link prefetch={false} href={`/clientes/${i.clienteId}`} className="underline">{i.cliente}</Link> : i.cliente} · venceu {fmtData.format(i.vencimento)}</span>
                  <span className="text-right"><Selo tom={tomFaixa(i.faixa)}>{i.diasAtraso} dia(s)</Selo></span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-texto-suave">Para dar baixa, use a lista de contas no <Link href="/financeiro#lancamentos" className="underline">financeiro</Link>.</p>
        </Cartao>
      </div>
    </>
  );
}
