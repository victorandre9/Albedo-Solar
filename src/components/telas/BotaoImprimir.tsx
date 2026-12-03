"use client";

export function BotaoImprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="fundo-acao inline-flex min-h-11 items-center rounded-xl px-4 font-semibold text-sobre-acao">
      Imprimir / salvar PDF
    </button>
  );
}
