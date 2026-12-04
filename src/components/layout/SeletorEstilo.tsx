import { escolherEstilo } from "@/app/acoes/estilo";
import type { Estilo } from "@/lib/tema/tema";

export const NOME_ESTILO: Record<Estilo, string> = { moderno: "Moderno", classico: "Clássico" };

/**
 * Troca de visual da pessoa (fica salva neste aparelho). Sem escolha, vale o padrão da empresa.
 * Funciona sem JavaScript: é um formulário comum.
 */
export function SeletorEstilo({ preferencia, daEmpresa, className = "" }: { preferencia: Estilo | null; daEmpresa: Estilo; className?: string }) {
  const atual = preferencia ?? daEmpresa;
  return (
    <form action={escolherEstilo} className={`flex flex-col gap-1.5 ${className}`}>
      <p aria-hidden="true" className="text-xs font-semibold text-texto-suave">Visual do app</p>
      <div role="group" aria-label="Visual do app" className="inline-flex w-full gap-1 rounded-xl border border-borda bg-fundo p-1">
        {(["moderno", "classico"] as const).map((e) => (
          <button
            key={e}
            type="submit"
            name="estilo"
            value={e}
            aria-pressed={atual === e}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold transition-colors ${
              atual === e ? "fundo-profundo" : "text-texto-suave hover:bg-superficie hover:text-texto"
            }`}
          >
            {NOME_ESTILO[e]}
          </button>
        ))}
      </div>
      {preferencia ? (
        <button type="submit" name="estilo" value="empresa" className="min-h-11 w-fit rounded-lg px-1 text-left text-xs text-texto-suave underline">
          Usar o padrão da empresa ({NOME_ESTILO[daEmpresa]})
        </button>
      ) : (
        <p className="text-xs text-texto-suave">Padrão da empresa.</p>
      )}
    </form>
  );
}
