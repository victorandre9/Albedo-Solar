import type { Metadata } from "next";
import Link from "next/link";
import { Check, MapPin, Navigation } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { AvisoExemplo, Selo } from "@/components/ui/primitivos";
import { HOJE_EXTERNO_EXEMPLO as V } from "@/lib/exemplo/vendedor-externo";
import { moedaInteira, percentual } from "@/lib/formato";

export const metadata: Metadata = { title: "Vendedor · Hoje" };

export default function HojeDoVendedorExterno() {
  return (
    <>
      <CabecalhoCelular
        linha={<>{V.data} · {V.regiao}</>}
        titulo="Hoje"
        extra={<Selo tom="secundaria">Apoio: {V.apoio}</Selo>}
      />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        <AvisoExemplo />

        <section aria-labelledby="rota" className="flex items-center justify-between gap-3 relevo fundo-primaria-suave rounded-[18px] px-4 py-3.5">
          <div>
            <h2 id="rota" className="text-lg font-bold text-primaria-texto">Rota do dia</h2>
            <p className="numeros text-sm text-primaria-texto">{V.rota.visitas} visitas · {V.rota.km} km</p>
          </div>
          <Link href="/vendedor/clientes" className="flex min-h-12 items-center gap-2 rounded-xl fundo-acao px-4 font-bold text-sobre-acao">
            <Navigation aria-hidden="true" size={18} /> Abrir rota
          </Link>
        </section>

        <h2 className="mt-1 px-1 text-sm font-semibold text-texto-suave">Visitas</h2>
        <ol className="flex flex-col gap-2.5">
          {V.visitas.map((v) => {
            const proxima = v.status === "proxima";
            return (
              <li
                key={v.id}
                className={`relevo rounded-[18px] border bg-superficie px-4 py-3.5 ${proxima ? "border-2 border-primaria" : "border-borda"}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="numeros font-titulo text-xl font-extrabold">{v.hora}</span>
                  {v.status === "feita" && (
                    <Selo tom="primaria">
                      <Check aria-hidden="true" size={13} strokeWidth={3} className="mr-1" />
                      Check-in {v.checkin}
                    </Selo>
                  )}
                  {proxima && <Selo tom="destaque">Próxima</Selo>}
                </div>
                <p className="mt-0.5 text-base font-semibold">{v.cliente}</p>
                <p className="flex items-center gap-1 text-sm text-texto-suave">
                  <MapPin aria-hidden="true" size={14} /> {v.bairro}
                </p>
                <p className="mt-1 text-sm">{v.objetivo}</p>
                {proxima && (
                  <Link
                    href="/vendedor/clientes"
                    className="mt-3 flex min-h-12 items-center justify-center rounded-xl fundo-acao font-bold text-sobre-acao"
                  >
                    Fazer check-in
                  </Link>
                )}
              </li>
            );
          })}
        </ol>

        <Link href="/vendedor/comissao" className="relevo flex items-center justify-between gap-3 rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <div>
            <p className="text-sm font-semibold">Minha comissão no mês</p>
            <p className="numeros font-titulo text-[22px] font-extrabold">{moedaInteira(V.comissao.previstaMes)}</p>
            <p className="text-[13px] text-texto-suave">{V.comissao.parcelasAReceber} parcelas a receber · {percentual(V.comissao.meta)} da meta</p>
          </div>
          <Selo tom="neutro">Ver extrato</Selo>
        </Link>
      </main>
    </>
  );
}
