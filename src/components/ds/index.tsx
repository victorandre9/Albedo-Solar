import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from "lucide-react";
import type { Variacao } from "@/lib/comparativo";
import { NumeroAnimado } from "./NumeroAnimado";
import { formatarNumero, type FormatoNumero } from "./formatos";

/*
 * Design System Albedo. Peças pequenas e reutilizáveis; cores só por tokens do tema.
 * Medidas: cartão rounded-2xl (16px) com p-4/p-5; controles rounded-xl, alvo mínimo 44px.
 */

export type { FormatoNumero } from "./formatos";
export { NumeroAnimado } from "./NumeroAnimado";

/** Navegação segmentada (abas de seção ou atalhos de período). O item atual tem aria-current. */
export function Segmentado({ rotulo, itens, compacto = false }: { rotulo: string; itens: { href: string; rotulo: string; atual: boolean }[]; compacto?: boolean }) {
  return (
    <nav aria-label={rotulo} className="max-w-full overflow-x-auto">
      <ul className="inline-flex gap-1 rounded-xl border border-borda bg-superficie p-1">
        {itens.map((i) => (
          <li key={i.href}>
            <Link
              prefetch={false}
              href={i.href}
              aria-current={i.atual ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-lg whitespace-nowrap ${compacto ? "px-3 text-[13px]" : "px-4 text-sm"} font-semibold transition-colors ${
                i.atual ? "fundo-profundo" : "text-texto-suave hover:bg-fundo hover:text-texto"
              }`}
            >
              {i.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Botão só com ícone: o nome vai em aria-label e na dica do mouse. */
export function BotaoIcone({ href, rotulo, icone: Icone }: { href: string; rotulo: string; icone: LucideIcon }) {
  return (
    <Link
      prefetch={false}
      href={href}
      aria-label={rotulo}
      title={rotulo}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-borda bg-superficie text-texto-suave transition-colors hover:border-borda-forte hover:text-texto"
    >
      <Icone aria-hidden="true" size={19} strokeWidth={1.8} />
    </Link>
  );
}

/** Variação contra o período anterior, com sinal e seta (não depende só da cor). */
export function ChipVariacao({ v, contra, sobreEscuro = false }: { v: Variacao | null; contra: string; sobreEscuro?: boolean }) {
  if (!v) return null;
  const Seta = v.direcao === "sobe" ? ArrowUpRight : v.direcao === "desce" ? ArrowDownRight : Minus;
  const cor = sobreEscuro
    ? "bg-superficie/15 text-sobre-acao"
    : v.melhor === null ? "bg-fundo text-texto-suave" : v.melhor ? "bg-primaria-suave text-primaria-texto" : "bg-perigo-suave text-perigo";
  return (
    <span title={`Em relação a ${contra}`} className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${cor}`}>
      <Seta aria-hidden="true" size={13} strokeWidth={2.2} />
      <span className="numeros">{v.texto}</span>
      {/* O período comparado já aparece no cabeçalho; aqui fica na dica e para leitor de tela. */}
      <span className="sr-only">em relação a {contra}</span>
    </span>
  );
}

/** Barra de progresso (0 a 1). O texto do valor fica fora, ao lado. */
export function BarraProgresso({ valor, rotulo, tom = "primaria", sobreEscuro = false }: { valor: number | null; rotulo: string; tom?: "primaria" | "destaque" | "perigo"; sobreEscuro?: boolean }) {
  const pct = Math.max(0, Math.min(1, valor ?? 0));
  const cor = { primaria: "bg-primaria", destaque: "bg-destaque", perigo: "bg-perigo" }[tom];
  return (
    <div role="img" aria-label={`${rotulo}: ${valor == null ? "sem dado" : `${Math.round(pct * 100)}%`}`} className={`h-1.5 w-full overflow-hidden rounded-full ${sobreEscuro ? "bg-superficie/20" : "bg-fundo"}`}>
      <div className={`h-full rounded-full ${sobreEscuro ? "bg-destaque" : cor} transition-[width] duration-700 ease-out`} style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

/** Título de seção com ação opcional à direita. */
export function TituloSecao({ id, titulo, detalhe, acao }: { id: string; titulo: string; detalhe?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-bold">{titulo}</h2>
        {detalhe && <p className="text-[13px] text-texto-suave">{detalhe}</p>}
      </div>
      {acao}
    </div>
  );
}

/** Caixa padrão de seção. */
export function Painel({ id, titulo, detalhe, acao, className = "", children }: { id: string; titulo: string; detalhe?: string; acao?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`relevo flex min-w-0 animate-entrar flex-col gap-3 rounded-2xl border border-borda bg-superficie p-4 sm:p-5 ${className}`}>
      <TituloSecao id={id} titulo={titulo} detalhe={detalhe} acao={acao} />
      {children}
    </section>
  );
}

/** Link "ver mais" que aparece nos cartões. */
export function LinkVer({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link prefetch={false} href={href} className="inline-flex min-h-11 items-center gap-1 text-[13px] font-semibold text-primaria-texto hover:underline">
      {children} <ArrowRight aria-hidden="true" size={14} />
    </Link>
  );
}

/**
 * Indicador do grid. Com href o cartão inteiro abre a origem do número.
 * `valor` numérico anima na troca de período; texto livre (ex.: modelo do veículo) aparece como está.
 */
export function CartaoKpi({ rotulo, icone: Icone, valor, formato, detalhe, variacao, contra, progresso, tom, href }: {
  rotulo: string; icone?: LucideIcon; valor: number | string | null; formato?: FormatoNumero; detalhe?: string;
  variacao?: Variacao | null; contra?: string; progresso?: { valor: number | null; tom?: "primaria" | "destaque" | "perigo" }; tom?: "destaque" | "perigo"; href?: string;
}) {
  const aviso = tom === "perigo" ? "border-perigo/40" : tom === "destaque" ? "border-destaque" : "border-borda";
  return (
    <article className={`relevo relative flex min-w-0 animate-entrar flex-col gap-2 rounded-2xl border bg-superficie p-4 ${aviso} ${href ? "transition-colors hover:border-borda-forte" : ""}`}>
      <header className="flex items-start justify-between gap-2">
        <h3 className="text-[13px] leading-snug font-medium text-texto-suave">
          {href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-2xl">{rotulo}</Link> : rotulo}
        </h3>
        {Icone && <Icone aria-hidden="true" size={17} strokeWidth={1.8} className="shrink-0 text-primaria" />}
      </header>
      <p className="numeros font-titulo text-[24px] leading-none font-bold tracking-tight">
        {valor == null ? "—" : typeof valor === "number" && formato ? <NumeroAnimado valor={valor} formato={formato} /> : valor}
      </p>
      {progresso && <BarraProgresso valor={progresso.valor} rotulo={rotulo} tom={progresso.tom} />}
      {(detalhe || variacao) && (
        <div className="flex flex-col gap-1.5">
          {detalhe && <p className="text-xs leading-snug text-texto-suave">{detalhe}</p>}
          {variacao && contra && <ChipVariacao v={variacao} contra={contra} />}
        </div>
      )}
    </article>
  );
}

/** Cartão principal em verde profundo (o número que abre a tela). */
export function CartaoDestaque({ rotulo, valor, formato, variacao, contra, href, rotuloLink = "Ver de onde vem", children }: {
  rotulo: string; valor: number | null; formato: FormatoNumero; variacao?: Variacao | null; contra?: string; href?: string; rotuloLink?: string; children?: ReactNode;
}) {
  return (
    <article className="fundo-profundo relative flex min-w-0 animate-entrar flex-col gap-4 overflow-hidden rounded-2xl p-5 sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full border-[28px] border-superficie/5" />
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold opacity-90">{rotulo}</h2>
        {variacao && contra && <ChipVariacao v={variacao} contra={contra} sobreEscuro />}
      </header>
      <p className="numeros font-titulo text-[34px] leading-none font-extrabold tracking-tight sm:text-[40px]">
        {valor == null ? "—" : <NumeroAnimado valor={valor} formato={formato} />}
      </p>
      {children}
      {href && (
        <Link prefetch={false} href={href} className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl text-sm font-semibold underline-offset-4 hover:underline">
          {rotuloLink} <ArrowRight aria-hidden="true" size={15} />
        </Link>
      )}
    </article>
  );
}

/** Lista de barras horizontais com valor (ex.: receita por linha). `fracao` define o comprimento. */
export function BarrasHorizontais({ itens, rotulo }: { itens: { nome: string; fracao: number; valor: string; extra?: string; href?: string; tom?: "primaria" | "destaque" | "perigo" }[]; rotulo: string }) {
  if (itens.length === 0) return <p className="text-sm text-texto-suave">Nenhum registro no período.</p>;
  return (
    <ul aria-label={rotulo} className="flex flex-col gap-3">
      {itens.map((i) => (
        <li key={i.nome} className="relative flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">
              {i.href ? <Link prefetch={false} href={i.href} className="after:absolute after:inset-0 hover:underline">{i.nome}</Link> : i.nome}
            </span>
            <span className="numeros shrink-0 font-semibold">{i.valor}{i.extra && <span className="ml-1.5 text-xs font-normal text-texto-suave">{i.extra}</span>}</span>
          </div>
          <BarraProgresso valor={i.fracao} rotulo={i.nome} tom={i.tom} />
        </li>
      ))}
    </ul>
  );
}

/** Texto de um número no formato do DS (para usar fora do NumeroAnimado). */
export const fmt = formatarNumero;
