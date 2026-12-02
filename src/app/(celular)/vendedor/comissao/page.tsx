import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { extrato, ranking } from "@/servicos/comissoes";
import { formatarCentavos } from "@/lib/dinheiro";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Minha comissão" };

const STATUS = { PREVISTA: ["Prevista", "neutro"], LIBERADA: ["A receber", "destaque"], PAGA: ["Paga", "primaria"], CANCELADA: ["Cancelada", "neutro"], ESTORNO: ["Estorno", "perigo"] } as const;
const MARCO = { CONTRATO: "contrato", PAGAMENTO: "pagamento", CONCLUSAO: "conclusão" };

export default async function MinhaComissao() {
  const ctx = await exigirApp("vendedor");
  const mes = hojeIso(new Date(agoraMs())).slice(0, 7);
  const [ex, r] = await Promise.all([extrato(ctx), ranking(ctx, mes)]);
  const eu = [...r.externos, ...r.internos].find((x) => x.vendedorId === ctx.usuarioId);
  return (
    <>
      <CabecalhoCelular linha="Extrato" titulo="Minha comissão" />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        <section className="relevo fundo-primaria-suave rounded-[18px] px-4 py-3.5 text-primaria-texto">
          <p className="text-sm font-semibold">A receber</p>
          <p className="numeros font-titulo text-3xl font-extrabold">{formatarCentavos(ex.resumo.aReceberCentavos)}</p>
          <p className="text-sm">Prevista {formatarCentavos(ex.resumo.previstoCentavos)} · paga {formatarCentavos(ex.resumo.pagoCentavos)}</p>
        </section>
        {eu && (
          <section className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
            <p className="text-sm font-semibold">Meta do mês</p>
            <p className="numeros font-titulo text-xl font-extrabold">{eu.metaCentavos ? `${Math.round(eu.atingido * 100)}%` : "Sem meta"}</p>
            <p className="text-sm text-texto-suave">{formatarCentavos(eu.vendidoCentavos)} vendidos · conversão {eu.enviados ? `${Math.round(eu.conversao * 100)}%` : "—"}</p>
            {eu.metaCentavos > 0 && (
              <div className="mt-2 h-2 rounded bg-fundo" aria-hidden="true"><div className="fundo-marca h-2 rounded" style={{ width: `${Math.min(100, eu.atingido * 100)}%` }} /></div>
            )}
          </section>
        )}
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
