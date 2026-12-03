"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import type { EstadoAcao } from "@/lib/acao";
import { Mensagem } from "@/components/ui/formulario";

type Acao = (e: EstadoAcao, f: FormData) => Promise<EstadoAcao>;

/**
 * Botão que pega a localização do aparelho e envia junto com os campos.
 * Com permitirSemGps, se o GPS falhar envia mesmo assim (sem coordenadas).
 */
export function BotaoGps({
  acao,
  campos,
  children,
  permitirSemGps = false,
  className = "",
  secundario = false,
}: {
  acao: Acao;
  campos: Record<string, string>;
  children: ReactNode;
  permitirSemGps?: boolean;
  className?: string;
  secundario?: boolean;
}) {
  const [estado, enviar] = useActionState(acao, {});
  const [pendente, iniciar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);

  function mandar(pos?: GeolocationPosition) {
    const f = new FormData();
    for (const [k, v] of Object.entries(campos)) f.set(k, v);
    if (pos) {
      f.set("lat", String(pos.coords.latitude));
      f.set("lng", String(pos.coords.longitude));
      f.set("precisao", String(Math.round(pos.coords.accuracy)));
    }
    iniciar(() => enviar(f));
  }

  function clicar() {
    setAviso(null);
    if (!("geolocation" in navigator)) {
      if (permitirSemGps) return mandar();
      setAviso("Este aparelho não informa a localização.");
      return;
    }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBuscando(false);
        mandar(pos);
      },
      () => {
        setBuscando(false);
        if (permitirSemGps) {
          setAviso("Sem GPS: registrado sem localização.");
          mandar();
        } else setAviso("Não foi possível obter a localização. Permita o acesso ao GPS para este site e tente novamente.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={clicar}
        disabled={pendente || buscando}
        aria-busy={pendente || buscando}
        className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-bold disabled:opacity-60 ${secundario ? "border border-borda-forte bg-superficie text-texto" : "fundo-acao text-sobre-acao"}`}
      >
        {buscando ? "Obtendo localização…" : pendente ? "Registrando…" : children}
      </button>
      {aviso && <p role="alert" className="mt-2 rounded-lg bg-perigo-suave px-3 py-2 text-sm text-perigo">{aviso}</p>}
      <Mensagem key={estado.quando} estado={estado} />
    </div>
  );
}
