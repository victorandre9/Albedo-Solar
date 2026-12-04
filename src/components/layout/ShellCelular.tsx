import type { ReactNode } from "react";
import type { ItemMenu } from "@/lib/navegacao";
import { BarraInferior } from "./BarraInferior";
import { IndicadorFila } from "@/components/telas/IndicadorFila";
import { RegistraSW } from "@/components/telas/RegistraSW";
import { BotaoSair } from "@/components/telas/BotaoSair";
import { BotaoVoltar } from "./BotaoVoltar";

/** Moldura do app de celular (PWA). Em tela larga, fica centralizada na largura de um celular. */
export function ShellCelular({
  abas,
  rotulo,
  acaoSair,
  rotuloSair = "Sair",
  usuarioId,
  inicio,
  extra,
  children,
}: {
  abas: ItemMenu[];
  rotulo: string;
  acaoSair?: () => Promise<void>;
  rotuloSair?: string;
  usuarioId: string;
  /** Tela inicial do app (ali o botão voltar some). */
  inicio: string;
  /** Fim da página, antes do sair (ex.: troca de visual). */
  extra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fundo-aurora relative mx-auto flex min-h-dvh max-w-md flex-col text-[15px] sm:border-x sm:border-borda">
      <RegistraSW />
      <BotaoVoltar inicio={inicio} />
      <IndicadorFila usuarioId={usuarioId} />
      {/* Trocar usuário à vista no topo de toda tela (o do fim da página continua). */}
      {acaoSair && (
        <div id="trocar-topo" className="absolute top-[max(1.25rem,env(safe-area-inset-top))] right-4 z-20 print:hidden">
          <BotaoSair
            acao={acaoSair}
            rotulo={rotuloSair}
            rotuloVisivel={rotuloSair === "Sair" ? "Sair" : "Trocar"}
            classeRotulo="max-[359px]:sr-only"
            comIcone
            tamanhoIcone={18}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-borda-forte bg-superficie/80 px-3 text-sm font-semibold whitespace-nowrap text-primaria-texto backdrop-blur max-[359px]:px-0 moderno:vidro-flutuante"
          />
        </div>
      )}
      {/* Espaço do menu fixo do rodapé, para o fim da página não ficar escondido atrás dele. */}
      <div className="flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        {children}
        {extra && <div className="px-4 pt-4">{extra}</div>}
        {acaoSair && (
          <div className="px-4 pt-2 pb-6 text-center">
            <BotaoSair acao={acaoSair} rotulo={rotuloSair} className="min-h-11 px-4 text-sm text-texto-suave underline" />
          </div>
        )}
      </div>
      <BarraInferior abas={abas} rotulo={rotulo} />
    </div>
  );
}

export function CabecalhoCelular({ linha, titulo, extra }: { linha: ReactNode; titulo: string; extra?: ReactNode }) {
  return (
    <header className="border-b border-white/50 bg-superficie/55 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 backdrop-blur-xl backdrop-saturate-150">
      <div className="flex min-h-11 items-center justify-between gap-2 text-[13px] text-texto-suave [body:has(#voltar-flutuante)_&]:pl-12 [body:has(#trocar-topo)_&]:pr-28 max-[359px]:[body:has(#trocar-topo)_&]:pr-13">
        <span>{linha}</span>
        {extra}
      </div>
      <h1 className="mt-1.5 text-[32px] font-extrabold">{titulo}</h1>
    </header>
  );
}
