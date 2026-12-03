"use client";

import { useEffect } from "react";

/** Durante plantão ou chamado, informa a posição a cada 3 minutos (usada no despacho). Fora disso, nada é enviado. */
export function EnviaPosicao({ acao, ativo }: { acao: (lat: number, lng: number, precisao: number) => Promise<void>; ativo: boolean }) {
  useEffect(() => {
    if (!ativo || !("geolocation" in navigator)) return;
    const enviar = () =>
      navigator.geolocation.getCurrentPosition(
        (p) => void acao(p.coords.latitude, p.coords.longitude, Math.round(p.coords.accuracy)).catch(() => {}),
        () => {},
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 },
      );
    enviar();
    const id = setInterval(enviar, 3 * 60_000);
    return () => clearInterval(id);
  }, [acao, ativo]);
  if (!ativo) return null;
  return <p className="px-4 pt-2 text-xs text-texto-suave">Sua localização é enviada a cada 3 minutos apenas durante o plantão ou em atendimento, para fins de despacho.</p>;
}
