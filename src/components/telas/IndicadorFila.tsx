"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw, TriangleAlert } from "lucide-react";
import { dispensarRecusado, pendentes, recusados, sincronizar, type Recusado } from "@/lib/campo-cliente";

const NOME = { INICIAR: "Início da OS", ITEM: "Item", FOTO: "Foto", ASSINATURA: "Assinatura", CONCLUIR: "Conclusão" } as Record<string, string>;

/** Quantas ações aguardam sinal, reenvio automático e lista do que o servidor recusou (com o motivo). */
export function IndicadorFila({ usuarioId }: { usuarioId: string }) {
  const router = useRouter();
  const [n, setN] = useState(0);
  const [ruins, setRuins] = useState<Recusado[]>([]);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let vivo = true;
    const contar = () => {
      pendentes(usuarioId).then((p) => vivo && setN(p.length)).catch(() => {});
      recusados(usuarioId).then((r) => vivo && setRuins(r)).catch(() => {});
    };
    const tentar = () =>
      sincronizar(usuarioId)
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
  }, [router, usuarioId]);

  return (
    <>
      {(!online || n > 0) && (
        <p role="status" className="sticky top-0 z-20 flex items-center gap-2 bg-destaque-suave px-4 py-2 text-sm font-semibold text-destaque-texto">
          {online ? <RefreshCw aria-hidden="true" size={16} /> : <CloudOff aria-hidden="true" size={16} />}
          {online ? `Enviando ${n} ${n === 1 ? "registro" : "registros"} guardados…` : `Sem sinal${n ? `: ${n} ${n === 1 ? "registro guardado" : "registros guardados"} no aparelho` : ". Os registros ficam salvos no aparelho e serão enviados quando a conexão voltar."}`}
        </p>
      )}
      {ruins.length > 0 && (
        <div role="alert" className="bg-perigo-suave px-4 py-2 text-sm text-perigo">
          <p className="flex items-center gap-2 font-semibold"><TriangleAlert aria-hidden="true" size={16} /> {ruins.length === 1 ? "1 registro não foi aceito" : `${ruins.length} registros não foram aceitos`}: refaça na OS.</p>
          <ul className="mt-1 flex flex-col gap-1">
            {ruins.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2">
                <span>{NOME[r.tipo] ?? r.tipo}: {r.motivo}</span>
                <button type="button" onClick={() => dispensarRecusado(r.id)} className="min-h-11 shrink-0 rounded-lg border border-perigo px-3 font-semibold">Ok</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
