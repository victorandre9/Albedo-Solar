import Link from "next/link";
import { Navigation, Phone } from "lucide-react";
import { Cronometro } from "@/components/ui/Cronometro";
import { Selo } from "@/components/ui/primitivos";
import { ROTULO_STATUS_CHAMADO, ROTULO_URGENCIA, TOM_URGENCIA } from "@/lib/plantao";
import { linkRota } from "@/lib/rota";

type Chamado = {
  id: string; numero: number; sintoma: string; endereco: string; bairro: string | null; telefone: string; nomeContato: string;
  urgencia: keyof typeof ROTULO_URGENCIA; status: keyof typeof ROTULO_STATUS_CHAMADO; prazoChegada: Date;
};

/** Chamado de plantão em destaque (amarelo), com a contagem da promessa. */
export function CartaoChamadoTecnico({ c, agora, children }: { c: Chamado; agora: number; children?: React.ReactNode }) {
  const rota = linkRota([c.endereco]);
  return (
    <section aria-labelledby="chamado" className="relevo fundo-destaque-suave rounded-[18px] border-2 border-destaque px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold tracking-wider text-destaque-texto uppercase">Chamado #{c.numero} · {ROTULO_STATUS_CHAMADO[c.status]}</span>
        {c.status !== "NO_LOCAL" && (
          <span><span className="sr-only">Tempo para chegar: </span><Cronometro segundosRestantes={Math.round((c.prazoChegada.getTime() - agora) / 1000)} className="text-[22px]" /></span>
        )}
      </div>
      <h2 id="chamado" className="mt-1 text-lg font-bold">{c.sintoma}</h2>
      <p className="mt-0.5 text-sm text-texto-suave">{c.nomeContato} · {c.endereco}</p>
      <p className="mt-1"><Selo tom={TOM_URGENCIA[c.urgencia]}>{ROTULO_URGENCIA[c.urgencia]}</Selo></p>
      <div className="mt-3 flex gap-2">
        {rota && <a href={rota} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-borda-forte bg-superficie font-semibold"><Navigation aria-hidden="true" size={18} /> Rota</a>}
        <a href={`tel:${c.telefone}`} aria-label="Ligar para o cliente" className="flex min-h-12 w-12 items-center justify-center rounded-xl border border-borda-forte bg-superficie"><Phone aria-hidden="true" size={20} /></a>
      </div>
      {children ?? <Link href="/tecnico/chamado" className="fundo-acao mt-2 flex min-h-12 items-center justify-center rounded-xl text-base font-bold text-sobre-acao">Abrir chamado</Link>}
    </section>
  );
}
