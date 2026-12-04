import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { relatorioVisitas } from "@/servicos/visitas";
import { fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Visitas comerciais" };

export default async function Visitas({ searchParams }: PageProps<"/comercial/visitas">) {
  const ctx = await exigirModulo("comercial");
  if (!temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL")) notFound();
  const pedido = String((await searchParams).dia ?? "");
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : hojeIso(new Date(agoraMs()));
  const rel = await relatorioVisitas(ctx, dia);
  return (
    <>
      <CabecalhoPagina sobretitulo="Comercial" titulo="Visitas comerciais" acoes={
        <form action="/comercial/visitas" className="flex items-end gap-2">
          <div><label htmlFor="dia" className="text-sm font-semibold">Dia</label><input id="dia" name="dia" type="date" defaultValue={dia} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></div>
          <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver</button>
        </form>
      } />
      <AbasComercial atual="/comercial/visitas" perfis={ctx.perfis} />
      {rel.length === 0 && <Cartao><p className="text-texto-suave">Nenhuma visita neste dia.</p></Cartao>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {rel.map((v) => (
          <Cartao key={v.vendedorId} titulo={v.nome} idTitulo={`vis-${v.vendedorId}`}>
            <p className="mb-2 text-sm text-texto-suave">{v.feitas} de {v.agendadas} feitas · {v.minutosEmCliente} min em cliente</p>
            <ul className="divide-y divide-borda text-sm">
              {v.visitas.map((x) => (
                <li key={x.id} className="py-2">
                  <p className="flex justify-between gap-2"><span className="font-semibold">{fmtHora.format(x.agendadaPara)} · {x.cliente.nome}</span><Selo tom={x.status === "FEITA" ? "primaria" : "neutro"}>{x.status === "FEITA" ? "Feita" : x.checkinEm ? "No cliente" : "Agendada"}</Selo></p>
                  <p className="text-texto-suave">{x.objetivo}{x.resultado ? ` → ${x.resultado}` : ""}</p>
                  {x.checkinLat != null && <p className="text-xs text-texto-suave">Check-in {fmtHora.format(x.checkinEm!)} · GPS ±{Math.round(x.checkinPrecisao ?? 0)} m</p>}
                </li>
              ))}
            </ul>
          </Cartao>
        ))}
      </div>
    </>
  );
}
