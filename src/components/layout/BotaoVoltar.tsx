"use client";

import { ArrowLeft } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { destinoVoltar, mostrarVoltar } from "./voltar";

/**
 * Botão voltar flutuante no canto superior esquerdo (só em tela pequena): acompanha a rolagem.
 * Volta pelo histórico quando a tela anterior é do próprio app; senão sobe um nível na rota.
 */
export function BotaoVoltar({ inicio, inicios = [inicio] }: { inicio: string; inicios?: readonly string[] }) {
  const rota = usePathname();
  const router = useRouter();
  if (!mostrarVoltar(rota, inicios)) return null;
  const voltar = () => {
    let doApp = false;
    try {
      doApp = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin;
    } catch {
      doApp = false;
    }
    if (doApp && window.history.length > 1) router.back();
    else router.push(destinoVoltar(rota, inicio));
  };
  return (
    <button
      id="voltar-flutuante"
      type="button"
      onClick={voltar}
      aria-label="Voltar à tela anterior"
      className="fixed top-[max(0.625rem,env(safe-area-inset-top))] left-2.5 z-50 flex size-11 items-center justify-center rounded-full border border-borda-forte bg-superficie/90 text-texto backdrop-blur shadow-md moderno:vidro-flutuante print:hidden lg:hidden"
    >
      <ArrowLeft aria-hidden="true" size={20} />
    </button>
  );
}
