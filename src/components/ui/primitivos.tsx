import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AnelProgresso } from "@/components/ds";

export type Tom = "primaria" | "destaque" | "secundaria" | "neutro" | "perigo";

const TOM_SUAVE: Record<Tom, string> = {
  primaria: "fundo-primaria-suave text-primaria-texto",
  destaque: "fundo-destaque-suave text-destaque-texto",
  secundaria: "bg-secundaria-suave text-secundaria-texto",
  neutro: "bg-fundo text-texto-suave",
  perigo: "bg-perigo-suave text-perigo",
};

export function Selo({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return (
    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TOM_SUAVE[tom]}`}>
      {children}
    </span>
  );
}

export function AvisoExemplo() {
  return <Selo tom="destaque">Dados de exemplo</Selo>;
}

export function Cartao({
  titulo,
  idTitulo,
  acao,
  className = "",
  children,
}: {
  titulo?: string;
  idTitulo?: string;
  acao?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={titulo ? idTitulo : undefined}
      className={`relevo min-w-0 rounded-2xl border border-borda bg-superficie p-4 sm:p-5 ${className}`}
    >
      {titulo && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id={idTitulo} className="text-lg font-bold">
            {titulo}
          </h2>
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

/** Moldura do tom no visual moderno: cartão sempre branco, o tom vira borda. */
const TOM_MODERNO: Record<Exclude<Tom, "neutro">, string> = {
  primaria: "moderno:border-l-4 moderno:border-l-primaria/60",
  destaque: "moderno:border-destaque",
  secundaria: "moderno:border-l-4 moderno:border-l-secundaria/50",
  perigo: "moderno:border-perigo/40",
};

/**
 * Número de resumo. Clássico: cartão em coluna (tom pinta o fundo).
 * Moderno: linha com ícone à esquerda e, se houver `progresso` (0 a 1, número real), anel à direita.
 */
export function Indicador({
  rotulo,
  valor,
  detalhe,
  tom,
  href,
  icone: Icone,
  progresso,
}: {
  rotulo: string;
  valor: string;
  detalhe: string;
  tom?: Exclude<Tom, "neutro">;
  /** Com href, o cartão inteiro abre a tela de onde o número vem. */
  href?: string;
  icone?: LucideIcon;
  progresso?: number | null;
}) {
  const cores = tom ? `${TOM_SUAVE[tom]} moderno:bg-superficie moderno:text-texto ${TOM_MODERNO[tom]}` : "bg-superficie";
  const anel = progresso != null;
  // @container: o cartão se ajusta à própria largura (estreito: sem ícone; mais estreito: sem anel).
  return (
    <div className={`relevo relative min-w-0 rounded-2xl border border-borda p-4 moderno:@container ${cores} ${href ? "hover:border-borda-forte" : ""}`}>
      <div className="moderno:flex moderno:items-center moderno:gap-4">
        {Icone && (
          <span aria-hidden="true" className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-primaria-suave text-primaria-texto moderno:flex moderno:@max-[19rem]:hidden">
            <Icone size={24} strokeWidth={1.8} />
          </span>
        )}
        <div className={`min-w-0 flex-1 ${Icone ? "moderno:border-l moderno:border-borda moderno:pl-4 moderno:@max-[19rem]:border-l-0 moderno:@max-[19rem]:pl-0" : ""}`}>
          <p className={`text-[13px] font-medium moderno:text-[15px] moderno:text-texto ${tom ? "" : "text-texto-suave"}`}>{href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-2xl">{rotulo} <span aria-hidden="true">→</span></Link> : rotulo}</p>
          <p className="numeros mt-1.5 font-titulo text-[24px] leading-tight font-bold tracking-tight text-texto moderno:mt-0.5 moderno:text-[28px] moderno:font-extrabold moderno:@max-[16rem]:text-[24px]">{valor}</p>
          <p className={`mt-1.5 text-xs moderno:mt-0.5 moderno:text-[13px] moderno:text-texto-suave ${tom ? "" : "text-texto-suave"}`}>{detalhe}</p>
        </div>
        {anel && (
          <div className="hidden shrink-0 moderno:block moderno:@max-[18rem]:hidden">
            <AnelProgresso valor={progresso} rotulo={rotulo} tom={tom === "destaque" ? "destaque" : tom === "perigo" ? "perigo" : "primaria"} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Abas de uma seção (links). Clássico: botões soltos. Moderno: faixa de vidro que rola de lado no celular. */
export function AbasSecao({ rotulo, abas, atual, className = "" }: { rotulo: string; abas: { href: string; rotulo: string }[]; atual: string; className?: string }) {
  return (
    <nav aria-label={rotulo} className={`flex flex-wrap gap-2 moderno:vidro-flutuante moderno:max-w-full moderno:flex-nowrap moderno:gap-1 moderno:self-start moderno:overflow-x-auto moderno:rounded-2xl moderno:p-1 ${className}`}>
      {abas.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-200 ${
            a.href === atual
              ? "relevo fundo-primaria-suave text-primaria-texto moderno:fundo-selecao moderno:shadow-none"
              : "border border-borda bg-superficie moderno:border-transparent moderno:bg-transparent moderno:text-texto-suave moderno:hover:text-texto"
          }`}
        >
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}

const BOTAO = {
  acao: "fundo-acao text-sobre-acao hover:brightness-110",
  contorno: "border border-borda-forte bg-superficie text-texto hover:bg-fundo",
} as const;

export function BotaoLink({
  href,
  variante = "acao",
  className = "",
  children,
  ...resto
}: {
  href: string;
  variante?: keyof typeof BOTAO;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold ${BOTAO[variante]} ${className}`}
      {...resto}
    >
      {children}
    </Link>
  );
}

export function CabecalhoPagina({
  sobretitulo,
  titulo,
  acoes,
}: {
  sobretitulo: ReactNode;
  titulo: string;
  acoes?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {/* No moderno o sobretítulo vira a etiqueta da seção (como "VISÃO EXECUTIVA"). */}
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-texto-suave moderno:font-semibold moderno:tracking-[0.06em] moderno:text-primaria-texto moderno:uppercase">{sobretitulo}</div>
        <h1 className="mt-0.5 text-[24px] leading-tight font-extrabold sm:text-[28px] moderno:text-[28px] moderno:tracking-tight sm:moderno:text-[30px]">{titulo}</h1>
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}
