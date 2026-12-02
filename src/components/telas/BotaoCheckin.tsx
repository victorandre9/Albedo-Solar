"use client";

import { MapPin } from "lucide-react";
import type { EstadoAcao } from "@/lib/acao";
import { BotaoGps } from "./BotaoGps";

type Acao = (e: EstadoAcao, f: FormData) => Promise<EstadoAcao>;

/** Check-in da visita comercial (GPS obrigatório). */
export function BotaoCheckin({ visitaId, acao }: { visitaId: string; acao: Acao }) {
  return (
    <BotaoGps acao={acao} campos={{ id: visitaId }} className="mt-3">
      <MapPin aria-hidden="true" size={18} /> Fazer check-in
    </BotaoGps>
  );
}
