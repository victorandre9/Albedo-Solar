import Link from "next/link";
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

/** Cor pelo percentual atingido: até 35% vermelho, até 70% amarelo, até 99% verde, 100% ou mais azul. */
export function faixaPct(pct: number | null | undefined): { barra: string; traco: string; tom: Tom } {
  const v = pct ?? 0;
  if (v >= 1) return { barra: "bg-secundaria", traco: "stroke-secundaria", tom: "secundaria" };
  if (v >= 0.7) return { barra: "bg-primaria", traco: "stroke-primaria", tom: "primaria" };
  if (v >= 0.35) return { barra: "bg-destaque", traco: "stroke-destaque", tom: "destaque" };
  return { barra: "bg-perigo", traco: "stroke-perigo", tom: "perigo" };
}

const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const formatarValor = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : inteiro(n));
const porDiaTexto = (n: number, dinheiro: boolean) => (dinheiro ? formatarCentavos(Math.round(n)) : n < 1 ? (n * 5).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "/semana" : n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }));

/** Barra meta × realizado com marcador do esperado até hoje. */
export function BarraMeta({ progresso, rotulo, fina = false }: { progresso: Progresso; rotulo: string; fina?: boolean }) {
  const pct = progresso.pct ?? 0;
  const esperado = progresso.meta > 0 ? Math.min(1, progresso.esperado / progresso.meta) : 0;
  return (
    <div
      role="img"
      aria-label={progresso.meta ? `${rotulo}: ${Math.round(pct * 100)}% da meta; esperado até hoje ${Math.round(esperado * 100)}%` : `${rotulo}: sem meta definida`}
      className={`relative w-full rounded-full bg-fundo shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)] ${fina ? "h-1.5" : "h-2"}`}
    >
      <div className={`h-full rounded-full ${faixaPct(progresso.pct).barra} transition-[width] duration-500`} style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct * 100))}%` }} />
      {progresso.meta > 0 && progresso.situacao !== "ATINGIDA" && (
        <span aria-hidden="true" className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie bg-texto ${fina ? "size-2.5" : "size-3"}`} style={{ left: `${esperado * 100}%` }} />
      )}
    </div>
  );
}

/** Anel de progresso (decorativo; o número ao lado é o texto). */
export function Anel({ pct, tamanho = 64 }: { pct: number; tamanho?: number }) {
  const traco = faixaPct(pct).traco;
  const grande = tamanho >= 100;
  const r = 26;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, pct));
  return (
    <div className="relative shrink-0" style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-fundo" />
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" className={traco} strokeDasharray={`${c * v} ${c}`} />
      </svg>
      <span className={`numeros absolute inset-0 grid place-items-center font-bold ${grande ? "font-titulo text-2xl font-extrabold" : pct >= 1 ? "text-[11.5px]" : "text-[13px]"}`}>{Math.round(pct * 100)}%</span>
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
const CAIXA = { padrao: "relevo border border-borda bg-superficie", vidro: "vidro vidro-claro" } as const;
export type Acabamento = keyof typeof CAIXA;

export function CartaoMetaVisual({ titulo, progresso, dinheiro, acabamento = "padrao", href }: { titulo: string; progresso: Progresso; dinheiro: boolean; acabamento?: Acabamento; href?: string }) {
  const s = SITUACAO[progresso.situacao];
  const fmt = (n: number) => formatarValor(n, dinheiro);
  const temMeta = progresso.meta > 0;
  const ritmo = progresso.porDia != null ? `${porDiaTexto(progresso.porDia, dinheiro)}${dinheiro || progresso.porDia >= 1 ? "/dia" : ""}` : "—";
  return (
    <article className={`${CAIXA[acabamento]} relative flex min-w-0 flex-col gap-3.5 rounded-3xl p-4 ${href ? "hover:border-borda-forte" : ""}`}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase"><TituloLink titulo={titulo} href={href} /></h3>
        <Selo tom={s.tom}>{s.rotulo}</Selo>
      </header>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="numeros font-titulo text-[26px] leading-tight font-extrabold tracking-tight">{fmt(progresso.realizado)}</p>
          <p className="numeros text-[13px] text-texto-suave">{temMeta ? <>de <span className="font-semibold text-texto">{fmt(progresso.meta)}</span></> : "Meta ainda não definida"}</p>
        </div>
        {temMeta && <Anel pct={progresso.pct ?? 0} />}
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

/** Título do cartão; com `href`, o cartão inteiro vira link (área de toque = cartão). */
function TituloLink({ titulo, href }: { titulo: string; href?: string }) {
  return href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-3xl">{titulo} <span aria-hidden="true" className="text-primaria-texto">→</span></Link> : <>{titulo}</>;
}

/** Indicador sem meta (taxa, tempo), no mesmo visual. Com pct, mostra o anel. */
export function CartaoNumero({ titulo, valor, detalhe, pct, acabamento = "padrao", href }: { titulo: string; valor: string; detalhe: string; pct?: number | null; acabamento?: Acabamento; href?: string }) {
  return (
    <article className={`${CAIXA[acabamento]} relative flex min-w-0 items-center justify-between gap-3 rounded-3xl p-4 ${href ? "hover:border-borda-forte" : ""}`}>
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase"><TituloLink titulo={titulo} href={href} /></h3>
        <p className="numeros font-titulo text-[26px] leading-tight font-extrabold tracking-tight">{valor}</p>
        <p className="text-xs text-texto-suave">{detalhe}</p>
      </div>
      {pct != null && <Anel pct={pct} tamanho={64} />}
    </article>
  );
}

/** Meta principal em destaque (faturamento): número grande, anel, barra e quatro apoios. */
export function DestaqueMeta({ titulo, progresso, dinheiro, legenda, href }: { titulo: string; progresso: Progresso; dinheiro: boolean; legenda?: string; href?: string }) {
  const s = SITUACAO[progresso.situacao];
  const fmt = (n: number) => formatarValor(n, dinheiro);
  const temMeta = progresso.meta > 0;
  const ritmo = progresso.porDia != null ? `${porDiaTexto(progresso.porDia, dinheiro)}${dinheiro || progresso.porDia >= 1 ? " por dia útil" : ""}` : "—";
  const apoios: [string, string][] = [
    ["Esperado até hoje", fmt(progresso.esperado)],
    ["Projeção do mês", fmt(progresso.projecao)],
    ["Faltam", progresso.faltam > 0 ? fmt(progresso.faltam) : "Meta batida"],
    ["Ritmo necessário", ritmo],
  ];
  return (
    <article className="relevo overflow-hidden rounded-3xl border border-borda bg-superficie">
      <div aria-hidden="true" className="fundo-marca h-1" />
      <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <header className="flex flex-wrap items-center gap-3">
            <h3 className="text-[12px] font-bold tracking-[0.08em] text-texto-suave uppercase">{titulo}</h3>
            <Selo tom={s.tom}>{s.rotulo}</Selo>
          </header>
          <div>
            <p className="numeros font-titulo text-[clamp(2rem,9vw,2.75rem)] leading-none font-extrabold tracking-tight">{fmt(progresso.realizado)}</p>
            <p className="numeros mt-2 text-sm text-texto-suave">{temMeta ? <>de <b className="text-texto">{fmt(progresso.meta)}</b> {legenda ?? "de meta no mês"}</> : "Meta ainda não definida"}</p>
            {href && <Link prefetch={false} href={href} className="inline-flex min-h-11 items-center text-sm font-semibold text-primaria-texto underline">Ver de onde vem →</Link>}
          </div>
          {temMeta && (
            <div className="flex flex-col gap-2">
              <div className="[&>div]:h-3"><BarraMeta progresso={progresso} rotulo={titulo} /></div>
              <p className="flex items-center gap-1.5 text-xs text-texto-suave"><span aria-hidden="true" className="size-2.5 rounded-full border-2 border-superficie bg-texto ring-1 ring-borda" /> Marcador: onde deveria estar hoje</p>
            </div>
          )}
        </div>
        {temMeta && <div className="self-center"><Anel pct={progresso.pct ?? 0} tamanho={140} /></div>}
      </div>
      {temMeta && (
        <dl className="grid grid-cols-1 divide-borda border-t border-borda bg-fundo/60 min-[400px]:grid-cols-2 lg:grid-cols-4 lg:divide-x">
          {apoios.map(([r, v]) => (
            <div key={r} className="px-6 py-4">
              <dt className="text-[11px] font-bold tracking-[0.08em] text-texto-suave uppercase">{r}</dt>
              <dd className="numeros mt-1 text-lg font-extrabold tracking-tight">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

/** Resumo "minha meta" para a tela inicial do celular: a meta principal e o percentual das demais. */
export function ResumoMinhaMeta({ cartoes, href }: { cartoes: { indicador: string; titulo: string; dinheiro: boolean; progresso: Progresso }[]; href: string }) {
  const [principal, ...outras] = cartoes;
  if (!principal) return null;
  const p = principal.progresso;
  const s = SITUACAO[p.situacao];
  const fmt = (n: number) => formatarValor(n, principal.dinheiro);
  return (
    <article className="relevo relative flex flex-col gap-2.5 rounded-[18px] border border-borda bg-superficie px-4 py-3.5 hover:border-borda-forte">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold"><Link href={href} className="after:absolute after:inset-0 after:rounded-[18px]">Minha meta do mês <span aria-hidden="true" className="text-primaria-texto">→</span></Link></h2>
        <Selo tom={s.tom}>{s.rotulo}</Selo>
      </header>
      <div>
        <p className="text-xs text-texto-suave">{principal.titulo}</p>
        <p className="numeros font-titulo text-[26px] leading-tight font-extrabold">{fmt(p.realizado)}<span className="ml-1.5 text-sm font-semibold text-texto-suave">{p.meta > 0 ? `de ${fmt(p.meta)}` : "· sem meta definida"}</span></p>
      </div>
      {p.meta > 0 && (
        <>
          <BarraMeta progresso={p} rotulo={principal.titulo} />
          <p className="numeros text-[13px] text-texto-suave">
            {p.faltam > 0 ? <>Faltam <b className="text-texto">{fmt(p.faltam)}</b>{p.porDia != null && <> · {porDiaTexto(p.porDia, principal.dinheiro)}{principal.dinheiro || p.porDia >= 1 ? " por dia útil" : ""}</>}</> : "Meta batida. Tudo que vier agora é extra."}
          </p>
        </>
      )}
      {outras.length > 0 && (
        <ul className="numeros grid grid-cols-3 gap-2 border-t border-borda pt-2.5 text-center">
          {outras.slice(0, 3).map((c) => (
            <li key={c.indicador} className="flex flex-col">
              <span className="text-[11px] text-texto-suave">{c.titulo.replace(/ \(R\$\)$/, "")}</span>
              <span className="font-bold">{c.progresso.meta > 0 ? `${Math.round((c.progresso.pct ?? 0) * 100)}%` : "—"}</span>
              <span className="text-[11px] text-texto-suave">{formatarValor(c.progresso.realizado, c.dinheiro)}{c.progresso.meta > 0 ? ` de ${formatarValor(c.progresso.meta, c.dinheiro)}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
