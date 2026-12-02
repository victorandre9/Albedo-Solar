import type { Tema } from "@/lib/tema/tema";

/** Logo provisória: sigla + nome. Troca pela logo oficial quando o cliente enviar. */
export function Marca({ marca }: { marca: Tema["marca"] }) {
  return (
    <span className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-full border-[3px] border-primaria font-titulo text-[13px] font-extrabold text-primaria-texto"
      >
        {marca.sigla}
      </span>
      <span className="font-titulo text-lg font-extrabold">
        <span className="text-primaria-texto">{marca.partes[0]}</span>
        <span className="text-destaque-texto">{marca.partes[1]}</span>
      </span>
    </span>
  );
}
