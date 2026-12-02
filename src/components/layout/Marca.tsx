import Image from "next/image";
import type { Tema } from "@/lib/tema/tema";

/** Logo da empresa + nome em gradiente (efeito 3D da marca). */
export function Marca({ marca, tamanho = 44 }: { marca: Tema["marca"]; tamanho?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <Image src={marca.logo} alt="" width={tamanho} height={tamanho} priority className="shrink-0" />
      <span className="font-titulo text-xl font-extrabold tracking-tight">
        <span className="texto-marca">{marca.partes[0]}</span>
        <span className="texto-sol">{marca.partes[1]}</span>
      </span>
    </span>
  );
}
