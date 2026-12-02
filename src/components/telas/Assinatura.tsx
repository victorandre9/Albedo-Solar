"use client";

import { useRef, useState } from "react";

/** Área para o cliente assinar com o dedo. Devolve PNG em base64. */
export function Assinatura({ aoConfirmar, desabilitado }: { aoConfirmar: (base64: string) => void; desabilitado?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const [vazia, setVazia] = useState(true);

  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function inicio(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = ref.current!.getContext("2d")!;
    ref.current!.setPointerCapture(e.pointerId);
    desenhando.current = true;
    const p = ponto(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#17211A";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = ponto(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setVazia(false);
  }
  function limpar() {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setVazia(true);
  }
  return (
    <div>
      <canvas
        ref={ref}
        width={600}
        height={220}
        role="img"
        aria-label="Área de assinatura: o cliente assina com o dedo"
        className="h-40 w-full touch-none rounded-xl border-2 border-dashed border-borda-forte bg-white"
        onPointerDown={inicio}
        onPointerMove={mover}
        onPointerUp={() => (desenhando.current = false)}
        onPointerCancel={() => (desenhando.current = false)}
      />
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={limpar} className="min-h-11 flex-1 rounded-xl border border-borda-forte bg-superficie font-semibold">Limpar</button>
        <button
          type="button"
          disabled={vazia || desabilitado}
          onClick={() => aoConfirmar(ref.current!.toDataURL("image/png").split(",")[1])}
          className="fundo-acao min-h-11 flex-1 rounded-xl font-semibold text-sobre-acao disabled:opacity-50"
        >
          Confirmar assinatura
        </button>
      </div>
    </div>
  );
}
