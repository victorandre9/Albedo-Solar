import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { extrato } from "@/servicos/comissoes";
import { desempenhoVendedor } from "@/servicos/desempenho";
import { CartaoMetaVisual, CartaoNumero } from "@/components/telas/Metas";
import { formatarCentavos } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Metas e comissão" };

const STATUS = { PREVISTA: ["Prevista", "neutro"], LIBERADA: ["A receber", "destaque"], PAGA: ["Paga", "primaria"], CANCELADA: ["Cancelada", "neutro"], ESTORNO: ["Estorno", "perigo"] } as const;
const MARCO = { CONTRATO: "contrato", PAGAMENTO: "pagamento", CONCLUSAO: "conclusão" };

export default async function MinhaComissao() {
  const ctx = await exigirApp("vendedor");
  const mes = hojeIso(new Date(agoraMs())).slice(0, 7);
  const [ex, d] = await Promise.all([extrato(ctx), desempenhoVendedor(ctx, mes, ctx.usuarioId, new Date(agoraMs()))]);
  return (
    <>
      <CabecalhoCelular linha={`${d.dias.decorridos} de ${d.dias.total} dias úteis`} titulo="Metas e comissão" />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        <h2 className="px-1 text-sm font-semibold text-texto-suave">Minhas metas do mês</h2>
        {d.cartoes.map((c) => <CartaoMetaVisual key={c.indicador} titulo={c.titulo} progresso={c.progresso} dinheiro={c.dinheiro} />)}
        <CartaoNumero titulo="Taxa de fechamento" valor={d.taxaFechamento == null ? "—" : `${Math.round(d.taxaFechamento * 100)}%`} detalhe="Propostas enviadas no mês que viraram venda" />
        <h2 className="px-1 pt-2 text-sm font-semibold text-texto-suave">Comissão</h2>
        <section className="relevo fundo-primaria-suave rounded-[18px] px-4 py-3.5 text-primaria-texto">
          <p className="text-sm font-semibold">A receber</p>
          <p className="numeros font-titulo text-3xl font-extrabold">{formatarCentavos(ex.resumo.aReceberCentavos)}</p>
          <p className="text-sm">Prevista {formatarCentavos(ex.resumo.previstoCentavos)} · paga {formatarCentavos(ex.resumo.pagoCentavos)}</p>
        </section>
        <h2 className="px-1 text-sm font-semibold text-texto-suave">Parcelas</h2>
        <ul className="flex flex-col gap-2">
          {ex.parcelas.map((p) => (
            <li key={p.id} className="rounded-[18px] border border-borda bg-superficie px-4 py-3 text-sm">
              <p className="flex items-center justify-between gap-2"><span className="font-semibold">#{p.orcamento.numero} {p.orcamento.cliente.nome}</span><Selo tom={STATUS[p.status][1]}>{STATUS[p.status][0]}</Selo></p>
              <p className="flex justify-between text-texto-suave"><span>Marco: {MARCO[p.marco]}</span><span className="numeros font-semibold text-texto">{formatarCentavos(p.valorCentavos)}</span></p>
            </li>
          ))}
          {ex.parcelas.length === 0 && <li className="text-texto-suave">Nenhuma comissão ainda.</li>}
        </ul>
      </main>
    </>
  );
}
