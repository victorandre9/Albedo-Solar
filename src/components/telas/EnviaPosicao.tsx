"use client";

import { useEffect } from "react";

/** Enquanto o app do técnico está aberto, informa a posição a cada 3 minutos (usada no despacho). */
export function EnviaPosicao({ acao }: { acao: (lat: number, lng: number, precisao: number) => Promise<void> }) {
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    const enviar = () =>
      navigator.geolocation.getCurrentPosition(
        (p) => void acao(p.coords.latitude, p.coords.longitude, Math.round(p.coords.accuracy)).catch(() => {}),
        () => {},
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 },
      );
    enviar();
    const id = setInterval(enviar, 3 * 60_000);
    return () => clearInterval(id);
  }, [acao]);
  return null;
}
