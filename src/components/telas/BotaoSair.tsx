"use client";

import { LogOut } from "lucide-react";
import { limparCacheDoApp } from "@/lib/campo-cliente";

/** Sair limpando as telas guardadas no aparelho (o que está na fila fica, preso ao usuário). */
export function BotaoSair({ acao, className = "", comIcone = false, rotulo = "Sair" }: { acao: () => Promise<void>; className?: string; comIcone?: boolean; rotulo?: string }) {
  return (
    <form
      action={async () => {
        await limparCacheDoApp().catch(() => {});
        await acao();
      }}
    >
      <button type="submit" className={className}>
        {comIcone && <LogOut aria-hidden="true" size={16} />} {rotulo}
      </button>
    </form>
  );
}
