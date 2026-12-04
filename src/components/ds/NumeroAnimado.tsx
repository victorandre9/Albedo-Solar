"use client";

import { useEffect, useRef, useState } from "react";
import { formatarNumero, type FormatoNumero } from "./formatos";

const DURACAO_MS = 520;

/**
 * Número que desliza do valor anterior ao novo quando muda (ex.: troca de período).
 * Na primeira pintura mostra o valor final direto (vem pronto do servidor).
 * Leitor de tela lê só o valor final; quem pede menos movimento não vê animação.
 */
export function NumeroAnimado({ valor, formato, className }: { valor: number; formato: FormatoNumero; className?: string }) {
  const [mostrado, setMostrado] = useState(valor);
  const anterior = useRef(valor);
  useEffect(() => {
    const de = anterior.current;
    anterior.current = valor;
    if (de === valor) return;
    // Quem pede menos movimento vê o valor novo direto (duração zero).
    const duracao = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : DURACAO_MS;
    const inicio = performance.now();
    let quadro = 0;
    const passo = (t: number) => {
      const k = duracao ? Math.min(1, (t - inicio) / duracao) : 1;
      const suave = 1 - (1 - k) ** 3;
      setMostrado(de + (valor - de) * suave);
      if (k < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return (
    <span className={className}>
      <span aria-hidden="true">{formatarNumero(mostrado, formato)}</span>
      <span className="sr-only">{formatarNumero(valor, formato)}</span>
    </span>
  );
}
