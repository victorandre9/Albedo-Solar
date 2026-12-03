import type { ReactNode } from "react";
import { Selo, type Tom } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import type { Progresso, Situacao } from "@/lib/metas-calculo";

/** Situação com texto (não depende só da cor). */
export const SITUACAO: Record<Situacao, { rotulo: string; tom: Tom; barra: string }> = {
  ATINGIDA: { rotulo: "Meta batida", tom: "primaria", barra: "bg-primaria" },
  ACIMA: { rotulo: "Acima do ritmo", tom: "primaria", barra: "bg-primaria" },
  NO_RITMO: { rotulo: "No ritmo", tom: "secundaria", barra: "bg-secundaria" },
  ABAIXO: { rotulo: "Abaixo do ritmo", tom: "perigo", barra: "bg-perigo" },
  NAO_ATINGIDA: { rotulo: "Meta não atingida", tom: "perigo", barra: "bg-perigo" },
  SEM_META: { rotulo: "Sem meta", tom: "neutro", barra: "bg-texto-suave" },
};

const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const formatarValor = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : inteiro(n));
const porDiaTexto = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : n < 1 ? (n * 5).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " por semana" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

/** Barra meta × realizado com marcador do esperado até hoje. */
export function BarraMeta({ progresso, rotulo, fina = false }: { progresso: Progresso; rotulo: string; fina?: boolean }) {
  const s = SITUACAO[progresso.situacao];
  const pct = progresso.pct ?? 0;
  const esperado = progresso.meta > 0 ? Math.min(1, progresso.esperado / progresso.meta) : 0;
  return (
    <div
      role="img"
      aria-label={progresso.meta ? `${rotulo}: ${Math.round(pct * 100)}% da meta; esperado até hoje ${Math.round(esperado * 100)}%` : `${rotulo}: sem meta definida`}
      className={`relative w-full overflow-visible rounded-full bg-fundo ${fina ? "h-2" : "h-3"}`}
    >
      <div className={`h-full rounded-full ${s.barra}`} style={{ width: `${Math.min(100, pct * 100)}%` }} />
      {progresso.meta > 0 && progresso.situacao !== "ATINGIDA" && (
        <span aria-hidden="true" className={`absolute top-1/2 w-0.5 -translate-y-1/2 rounded bg-texto ${fina ? "h-3.5" : "h-5"}`} style={{ left: `${esperado * 100}%` }} />
      )}
    </div>
  );
}

/** Cartão de uma meta: quanto fez, barra, situação, projeção e ritmo necessário. */
export function CartaoMetaVisual({ titulo, progresso, dinheiro }: { titulo: string; progresso: Progresso; dinheiro: boolean }) {
  const s = SITUACAO[progresso.situacao];
  const fmt = (n: number) => formatarValor(n, dinheiro);
  return (
    <article className="relevo flex min-w-0 flex-col gap-3 rounded-2xl border border-borda bg-superficie p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-texto-suave">{titulo}</h3>
        <Selo tom={s.tom}>{s.rotulo}</Selo>
      </div>
      <p className="numeros font-titulo text-[28px] leading-none font-extrabold">
        {fmt(progresso.realizado)}
        {progresso.meta > 0 && <span className="ml-1.5 text-sm font-semibold text-texto-suave">de {fmt(progresso.meta)} · {Math.round((progresso.pct ?? 0) * 100)}%</span>}
      </p>
      <BarraMeta progresso={progresso} rotulo={titulo} />
      {progresso.meta > 0 ? (
        <dl className="numeros grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <dt className="text-texto-suave">Esperado até hoje</dt>
          <dd className="text-right font-semibold">{fmt(progresso.esperado)}</dd>
          <dt className="text-texto-suave">Projeção do mês</dt>
          <dd className="text-right font-semibold">{fmt(progresso.projecao)}</dd>
          <dt className="text-texto-suave">Faltam</dt>
          <dd className="text-right font-semibold">{progresso.faltam > 0 ? fmt(progresso.faltam) : "—"}</dd>
          {progresso.porDia != null && (
            <>
              <dt className="text-texto-suave">Ritmo necessário</dt>
              <dd className="text-right font-semibold">{porDiaTexto(progresso.porDia, dinheiro)}{dinheiro || progresso.porDia >= 1 ? " por dia útil" : ""}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="text-xs text-texto-suave">Meta ainda não definida pelo gestor.</p>
      )}
    </article>
  );
}

export function GradeMetas({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>;
}

/** Indicador sem meta (taxa, tempo), no mesmo visual. */
export function CartaoNumero({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe: string }) {
  return (
    <article className="relevo flex min-w-0 flex-col gap-1.5 rounded-2xl border border-borda bg-superficie p-4">
      <h3 className="text-sm font-semibold text-texto-suave">{titulo}</h3>
      <p className="numeros font-titulo text-[28px] leading-none font-extrabold">{valor}</p>
      <p className="text-xs text-texto-suave">{detalhe}</p>
    </article>
  );
}
