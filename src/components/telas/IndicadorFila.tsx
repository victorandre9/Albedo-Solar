"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { pendentes, sincronizar } from "@/lib/campo-cliente";

/** Mostra quantas ações aguardam sinal e reenvia sozinho quando a conexão volta. */
export function IndicadorFila() {
  const router = useRouter();
  const [n, setN] = useState(0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let vivo = true;
    const contar = () => pendentes().then((p) => vivo && setN(p.length)).catch(() => {});
    const tentar = () =>
      sincronizar()
        .then((enviados) => {
          if (enviados > 0) router.refresh();
        })
        .catch(() => {})
        .finally(contar);
    const estado = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) tentar();
    };
    estado();
    window.addEventListener("online", estado);
    window.addEventListener("offline", estado);
    window.addEventListener("albedo-fila", contar);
    const id = setInterval(tentar, 30_000);
    return () => {
      vivo = false;
      clearInterval(id);
      window.removeEventListener("online", estado);
      window.removeEventListener("offline", estado);
      window.removeEventListener("albedo-fila", contar);
    };
  }, [router]);

  if (online && n === 0) return null;
  return (
    <p role="status" className="sticky top-0 z-20 flex items-center gap-2 bg-destaque-suave px-4 py-2 text-sm font-semibold text-destaque-texto">
      {online ? <RefreshCw aria-hidden="true" size={16} /> : <CloudOff aria-hidden="true" size={16} />}
      {online ? `Enviando ${n} ${n === 1 ? "registro" : "registros"} guardados…` : `Sem sinal${n ? `: ${n} ${n === 1 ? "registro guardado" : "registros guardados"} no aparelho` : ". O que você registrar fica guardado e vai quando o sinal voltar."}`}
    </p>
  );
}
