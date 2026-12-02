"use client";

import { useActionState, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import type { EstadoAcao } from "@/lib/acao";
import { Mensagem } from "@/components/ui/formulario";

type Acao = (e: EstadoAcao, f: FormData) => Promise<EstadoAcao>;

/** Pega a localização do aparelho e registra o check-in. Sem GPS, explica como liberar. */
export function BotaoCheckin({ visitaId, acao }: { visitaId: string; acao: Acao }) {
  const [estado, enviar] = useActionState(acao, {});
  const [pendente, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  function fazer() {
    setAviso(null);
    if (!("geolocation" in navigator)) {
      setAviso("Este aparelho não informa a localização.");
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        const f = new FormData();
        f.set("id", visitaId);
        f.set("lat", String(pos.coords.latitude));
        f.set("lng", String(pos.coords.longitude));
        f.set("precisao", String(Math.round(pos.coords.accuracy)));
        iniciar(() => enviar(f));
      },
      () => {
        setBuscando(false);
        setAviso("Não consegui a localização. Libere o GPS para este site e tente de novo.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={fazer}
        disabled={pendente || buscando}
        aria-busy={pendente || buscando}
        className="fundo-acao flex min-h-12 w-full items-center justify-center gap-2 rounded-xl font-bold text-sobre-acao disabled:opacity-60"
      >
        <MapPin aria-hidden="true" size={18} />
        {buscando ? "Pegando localização…" : pendente ? "Registrando…" : "Fazer check-in"}
      </button>
      {aviso && <p role="alert" className="mt-2 rounded-lg bg-perigo-suave px-3 py-2 text-sm text-perigo">{aviso}</p>}
      <Mensagem key={estado.quando} estado={estado} />
    </div>
  );
}
