"use client";

import { LogOut, UsersRound } from "lucide-react";
import { limparCacheDoApp } from "@/lib/campo-cliente";

/**
 * Sair limpando as telas guardadas no aparelho (o que está na fila fica, preso ao usuário).
 * `rotuloVisivel` mostra um texto curto (ex.: "Trocar"); o nome completo segue para leitor de tela.
 */
export function BotaoSair({
  acao,
  className = "",
  comIcone = false,
  rotulo = "Sair",
  rotuloVisivel,
  classeRotulo,
  tamanhoIcone = 16,
}: {
  acao: () => Promise<void>;
  className?: string;
  comIcone?: boolean;
  rotulo?: string;
  rotuloVisivel?: string;
  classeRotulo?: string;
  tamanhoIcone?: number;
}) {
  const Icone = rotulo === "Sair" ? LogOut : UsersRound;
  const texto = rotuloVisivel ?? rotulo;
  return (
    <form
      action={async () => {
        await limparCacheDoApp().catch(() => {});
        await acao();
      }}
    >
      <button type="submit" className={className} aria-label={texto !== rotulo || classeRotulo ? rotulo : undefined} title={rotulo}>
        {comIcone && <Icone aria-hidden="true" size={tamanhoIcone} />} {classeRotulo ? <span className={classeRotulo}>{texto}</span> : texto}
      </button>
    </form>
  );
}
