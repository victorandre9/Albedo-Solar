import type { Metadata } from "next";
import Link from "next/link";
import { Check, Phone } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Cronometro } from "@/components/ui/Cronometro";
import { AvisoExemplo, Selo } from "@/components/ui/primitivos";
import { HOJE_TECNICO_EXEMPLO as H } from "@/lib/exemplo/tecnico";

export const metadata: Metadata = { title: "Técnico · Hoje" };

const CARTAO = "relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5";

export default function HojeDoTecnico() {
  const c = H.chamado;
  return (
    <>
      <CabecalhoCelular
        linha={<>{H.data}{H.dePlantao && <> · <b className="text-primaria-texto">de plantão</b></>}</>}
        titulo="Hoje"
        extra={<Selo tom="primaria">Ponto {H.pontoEntrada}</Selo>}
      />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        <AvisoExemplo />

        <section aria-labelledby="chamado" className="relevo fundo-destaque-suave rounded-[18px] border-2 border-destaque px-4 py-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-bold tracking-wider text-destaque-texto uppercase">Chamado de plantão</span>
            <span className="text-right">
              <span className="sr-only">Tempo para chegar: </span>
              <Cronometro segundosRestantes={c.segundosRestantes} className="text-[22px]" />
            </span>
          </div>
          <h2 id="chamado" className="mt-1 text-lg font-bold">{c.titulo}</h2>
          <p className="mt-0.5 text-sm text-texto-suave">
            {c.cliente} · {c.bairro} · {c.distanciaKm.toLocaleString("pt-BR")} km
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              href="/tecnico/chamado"
              className="flex min-h-12 flex-1 items-center justify-center rounded-xl fundo-acao text-base font-bold text-sobre-acao"
            >
              Aceitar e ir
            </Link>
            <a
              href={`tel:${c.telefone}`}
              aria-label="Ligar para o cliente"
              className="flex min-h-12 w-12 items-center justify-center rounded-xl border border-borda-forte bg-superficie"
            >
              <Phone aria-hidden="true" size={20} />
            </a>
          </div>
        </section>

        <section className={`${CARTAO} flex items-center gap-3`}>
          <span aria-hidden="true" className="fundo-marca flex size-9 items-center justify-center rounded-full text-sobre-acao">
            <Check size={20} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">Checklist da {H.checklistVeiculo.veiculo} feito</p>
            <p className="numeros text-[13px] text-texto-suave">
              km {H.checklistVeiculo.km} · {H.checklistVeiculo.fotos} fotos · {H.checklistVeiculo.hora}
            </p>
          </div>
        </section>

        <h2 className="sr-only">Agenda do dia</h2>
        {H.agenda.map((a) => (
          <section key={a.hora} className={CARTAO}>
            <div className="flex items-baseline justify-between">
              <span className="numeros font-titulo text-xl font-extrabold">{a.hora}</span>
              <Selo tom={a.tom}>{a.tipo}</Selo>
            </div>
            <p className="mt-0.5 text-base font-semibold">{a.titulo}</p>
            <p className="mt-0.5 text-sm text-texto-suave">{a.detalhe}</p>
          </section>
        ))}

        <section className={`${CARTAO} flex items-center justify-between gap-2`}>
          <div>
            <p className="text-sm font-semibold">Estoque do veículo</p>
            <p className="text-[13px] text-destaque-texto">Falta {H.estoqueFaltando}</p>
          </div>
          <Link href="/tecnico/veiculo" className="flex min-h-11 items-center rounded-xl border border-borda-forte px-3.5 text-sm font-semibold">
            Pedir
          </Link>
        </section>
      </main>
    </>
  );
}
