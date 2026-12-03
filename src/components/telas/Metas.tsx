import type { ReactNode } from "react";
import { Selo, type Tom } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import type { Progresso, Situacao } from "@/lib/metas-calculo";

/** Situação com texto (não depende só da cor). */
export const SITUACAO: Record<Situacao, { rotulo: string; tom: Tom; barra: string; traco: string }> = {
  ATINGIDA: { rotulo: "Meta batida", tom: "primaria", barra: "bg-primaria", traco: "stroke-primaria" },
  ACIMA: { rotulo: "Acima do ritmo", tom: "primaria", barra: "bg-primaria", traco: "stroke-primaria" },
  NO_RITMO: { rotulo: "No ritmo", tom: "secundaria", barra: "bg-secundaria", traco: "stroke-secundaria" },
  ABAIXO: { rotulo: "Abaixo do ritmo", tom: "perigo", barra: "bg-perigo", traco: "stroke-perigo" },
  NAO_ATINGIDA: { rotulo: "Meta não atingida", tom: "perigo", barra: "bg-perigo", traco: "stroke-perigo" },
  SEM_META: { rotulo: "Sem meta", tom: "neutro", barra: "bg-texto-suave", traco: "stroke-texto-suave" },
};

const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const formatarValor = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : inteiro(n));
const porDiaTexto = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : n < 1 ? (n * 5).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "/semana" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

/** Barra meta × realizado com marcador do esperado até hoje. */
export function BarraMeta({ progresso, rotulo, fina = false }: { progresso: Progresso; rotulo: string; fina?: boolean }) {
  const s = SITUACAO[progresso.situacao];
  const pct = progresso.pct ?? 0;
  const esperado = progresso.meta > 0 ? Math.min(1, progresso.esperado / progresso.meta) : 0;
  return (
    <div
      role="img"
      aria-label={progresso.meta ? `${rotulo}: ${Math.round(pct * 100)}% da meta; esperado até hoje ${Math.round(esperado * 100)}%` : `${rotulo}: sem meta definida`}
      className={`relative w-full rounded-full bg-fundo shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)] ${fina ? "h-1.5" : "h-2"}`}
    >
      <div className={`h-full rounded-full ${s.barra} transition-[width] duration-500`} style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct * 100))}%` }} />
      {progresso.meta > 0 && progresso.situacao !== "ATINGIDA" && (
        <span aria-hidden="true" className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie bg-texto ${fina ? "size-2.5" : "size-3"}`} style={{ left: `${esperado * 100}%` }} />
      )}
    </div>
  );
}

/** Anel de progresso (decorativo; o número ao lado é o texto). */
export function Anel({ pct, traco, tamanho = 64 }: { pct: number; traco: string; tamanho?: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, pct));
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-fundo" />
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className={traco} strokeDasharray={`${c * v} ${c}`} />
      </svg>
      <span className="numeros absolute inset-0 grid place-items-center text-[13px] font-bold">{Math.round(pct * 100)}%</span>
    </div>
  );
}

function Mini({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0 px-2 first:pl-0 last:pr-0">
      <dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">{rotulo}</dt>
      <dd className="numeros mt-0.5 truncate text-[13px] font-bold">{valor}</dd>
    </div>
  );
}

/** Cartão de uma meta: quanto fez, anel, barra com o esperado, projeção e ritmo necessário. */
export function CartaoMetaVisual({ titulo, progresso, dinheiro }: { titulo: string; progresso: Progresso; dinheiro: boolean }) {
  const s = SITUACAO[progresso.situacao];
  const fmt = (n: number) => formatarValor(n, dinheiro);
  const temMeta = progresso.meta > 0;
  const ritmo = progresso.porDia != null ? `${porDiaTexto(progresso.porDia, dinheiro)}${dinheiro || progresso.porDia >= 1 ? "/dia" : ""}` : "—";
  return (
    <article className="relevo flex min-w-0 flex-col gap-3.5 rounded-2xl border border-borda bg-superficie p-4">
      <header className="flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{titulo}</h3>
        <Selo tom={s.tom}>{s.rotulo}</Selo>
      </header>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="numeros font-titulo text-[26px] leading-tight font-extrabold tracking-tight">{fmt(progresso.realizado)}</p>
          <p className="numeros text-[13px] text-texto-suave">{temMeta ? <>de <span className="font-semibold text-texto">{fmt(progresso.meta)}</span></> : "Meta ainda não definida"}</p>
        </div>
        {temMeta && <Anel pct={progresso.pct ?? 0} traco={s.traco} />}
      </div>
      {temMeta && (
        <>
          <div className="flex flex-col gap-1.5">
            <BarraMeta progresso={progresso} rotulo={titulo} />
            <p className="numeros flex justify-between text-[11.5px] text-texto-suave">
              <span>● Esperado hoje: <b className="text-texto">{fmt(progresso.esperado)}</b></span>
              <span>{progresso.faltam > 0 ? <>Faltam <b className="text-texto">{fmt(progresso.faltam)}</b></> : "Meta concluída"}</span>
            </p>
          </div>
          <dl className="grid grid-cols-2 divide-x divide-borda border-t border-borda pt-3">
            <Mini rotulo="Projeção do mês" valor={fmt(progresso.projecao)} />
            <Mini rotulo="Ritmo necessário" valor={ritmo} />
          </dl>
        </>
      )}
    </article>
  );
}

export function GradeMetas({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">{children}</div>;
}

/** Indicador sem meta (taxa, tempo), no mesmo visual. Com pct, mostra o anel. */
export function CartaoNumero({ titulo, valor, detalhe, pct }: { titulo: string; valor: string; detalhe: string; pct?: number | null }) {
  return (
    <article className="relevo flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-borda bg-superficie p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{titulo}</h3>
        <p className="numeros font-titulo text-[26px] leading-tight font-extrabold tracking-tight">{valor}</p>
        <p className="text-xs text-texto-suave">{detalhe}</p>
      </div>
      {pct != null && <Anel pct={pct} traco="stroke-secundaria" tamanho={56} />}
    </article>
  );
}
