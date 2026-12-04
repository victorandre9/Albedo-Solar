import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { extrato } from "@/servicos/comissoes";
import { desempenhoVendedor } from "@/servicos/desempenho";
import { CartaoMetaVisual, CartaoNumero } from "@/components/telas/Metas";
import { formatarCentavos } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/datas";
import { hrefDetalhe } from "@/lib/detalhe";
import Link from "next/link";
import { agoraMs } from "@/lib/tempo";
import { formatarKwp } from "@/lib/formato";

export const metadata: Metadata = { title: "Metas e comissão" };

const STATUS = { PREVISTA: ["Prevista", "neutro"], LIBERADA: ["A receber", "destaque"], PAGA: ["Paga", "primaria"], CANCELADA: ["Cancelada", "neutro"], ESTORNO: ["Estorno", "perigo"] } as const;
const MARCO = { CONTRATO: "Contrato", PAGAMENTO: "Pagamento", CONCLUSAO: "Conclusão" };

export default async function MinhaComissao() {
  const ctx = await exigirApp("vendedor");
  const mes = hojeIso(new Date(agoraMs())).slice(0, 7);
  const [ex, d] = await Promise.all([extrato(ctx), desempenhoVendedor(ctx, mes, ctx.usuarioId, new Date(agoraMs()))]);
  const ordem = { CONTRATO: 0, PAGAMENTO: 1, CONCLUSAO: 2 } as const;
  const grupos = new Map<number, { numero: number; cliente: string; total: number; parcelas: typeof ex.parcelas }>();
  for (const p of ex.parcelas) {
    const g = grupos.get(p.orcamento.numero) ?? { numero: p.orcamento.numero, cliente: p.orcamento.cliente.nome, total: 0, parcelas: [] };
    g.total += p.valorCentavos;
    g.parcelas.push(p);
    grupos.set(p.orcamento.numero, g);
  }
  // Cada meta abre os registros que a formam (só os do próprio vendedor).
  const chave: Record<string, string> = { FATURAMENTO: "VENDAS", CONTRATOS: "CONTRATOS", PROPOSTAS: "PROPOSTAS", VISITAS: "VISITAS" };
  const ver = (indicador: string) => (chave[indicador] ? hrefDetalhe(chave[indicador], mes, { pessoa: d.id }, "/vendedor/detalhe") : undefined);
  const vendas = [...grupos.values()].map((g) => ({ ...g, parcelas: [...g.parcelas].sort((a, b) => ordem[a.marco] - ordem[b.marco]) }));
  return (
    <>
      <CabecalhoCelular linha={`${d.dias.decorridos} de ${d.dias.total} dias úteis`} titulo="Metas e comissão" />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <h2 className="px-1 text-[12px] font-bold tracking-wide text-texto-suave uppercase">Minhas metas do mês</h2>
        {d.cartoes.map((c) => <CartaoMetaVisual key={c.indicador} titulo={c.titulo} progresso={c.progresso} dinheiro={c.dinheiro} acabamento="vidro" href={ver(c.indicador)} />)}
        {d.kwpVendidos > 0 && <CartaoNumero titulo="Potência solar vendida" valor={formatarKwp(d.kwpVendidos)} detalhe="Soma dos kWp das suas vendas no mês" acabamento="vidro" href={ver("FATURAMENTO")} />}
        <CartaoNumero href={ver("PROPOSTAS")} titulo="Taxa de fechamento" valor={d.taxaFechamento == null ? "—" : `${Math.round(d.taxaFechamento * 100)}%`} detalhe="Propostas enviadas no mês que viraram venda" pct={d.taxaFechamento} acabamento="vidro" />
        <h2 className="px-1 pt-3 text-[12px] font-bold tracking-wide text-texto-suave uppercase">Comissão</h2>
        <section className="vidro vidro-verde rounded-3xl text-primaria-texto">
          <div className="px-4 pt-4 pb-3">
            <p className="text-[12px] font-bold tracking-wide uppercase opacity-80">Liberada para receber</p>
            <p className="numeros font-titulo text-[32px] leading-tight font-extrabold tracking-tight">{formatarCentavos(ex.resumo.aReceberCentavos)}</p>
          </div>
          <dl className="grid grid-cols-2 divide-x divide-primaria-texto/15 border-t border-primaria-texto/15 bg-superficie/45 text-texto">
            <div className="px-4 py-2.5"><dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">Prevista</dt><dd className="numeros text-[15px] font-bold">{formatarCentavos(ex.resumo.previstoCentavos)}</dd></div>
            <div className="px-4 py-2.5"><dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">Já paga</dt><dd className="numeros text-[15px] font-bold">{formatarCentavos(ex.resumo.pagoCentavos)}</dd></div>
          </dl>
        </section>
        <h2 className="px-1 pt-3 text-[12px] font-bold tracking-wide text-texto-suave uppercase">Por venda</h2>
        <ul className="flex flex-col gap-2.5">
          {vendas.map((v) => (
            <li key={v.numero} className="vidro vidro-claro rounded-3xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold"><Link prefetch={false} href="/vendedor/propostas" className="inline-flex min-h-11 items-center underline decoration-borda-forte">{v.cliente}</Link></p>
                  <p className="text-xs text-texto-suave">Proposta #{v.numero}</p>
                </div>
                <p className="numeros shrink-0 text-right text-[15px] font-extrabold">{formatarCentavos(v.total)}</p>
              </div>
              <ol className="mt-3 grid grid-cols-3 gap-1.5">
                {v.parcelas.map((p) => (
                  <li key={p.id} className="flex min-w-0 flex-col gap-1 rounded-2xl bg-superficie/70 px-2.5 py-2 ring-1 ring-borda/60">
                    <span className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">{MARCO[p.marco]}</span>
                    <span className="numeros text-[13px] font-bold">{formatarCentavos(p.valorCentavos)}</span>
                    <Selo tom={STATUS[p.status][1]}>{STATUS[p.status][0]}</Selo>
                  </li>
                ))}
              </ol>
            </li>
          ))}
          {vendas.length === 0 && <li className="px-1 text-sm text-texto-suave">Nenhuma comissão ainda.</li>}
        </ul>
      </main>
    </>
  );
}
