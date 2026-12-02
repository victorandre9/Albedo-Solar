"use client";

import { useEffect, useState } from "react";
import { estadoCronometro, formatarMinutos, type EstadoCronometro } from "@/lib/cronometro";

const ESTILO: Record<EstadoCronometro, string> = {
  "no-prazo": "text-primaria-texto",
  atencao: "text-destaque-texto",
  atrasado: "text-perigo",
};

/** Contagem regressiva do prazo de chegada (promessa de 30 min do plantão). */
export function Cronometro({
  segundosRestantes,
  atencaoSegundos,
  className = "",
}: {
  segundosRestantes: number;
  /** A partir de quantos segundos restantes o tempo fica em atenção. Padrão: 10 min. */
  atencaoSegundos?: number;
  className?: string;
}) {
  const [restante, setRestante] = useState(segundosRestantes);

  useEffect(() => {
    const inicio = Date.now();
    const id = setInterval(() => {
      setRestante(segundosRestantes - Math.floor((Date.now() - inicio) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [segundosRestantes]);

  const estado = estadoCronometro(restante, { atencaoSegundos });
  return (
    <span
      role="timer"
      aria-live="off"
      data-estado={estado}
      className={`numeros font-titulo font-extrabold ${ESTILO[estado]} ${className}`}
    >
      {estado === "atrasado" ? `Atrasado ${formatarMinutos(restante)}` : formatarMinutos(restante)}
    </span>
  );
}
