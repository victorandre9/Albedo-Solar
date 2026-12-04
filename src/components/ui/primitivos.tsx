import Link from "next/link";
import type { ReactNode } from "react";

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

export function Indicador({
  rotulo,
  valor,
  detalhe,
  tom,
  href,
}: {
  rotulo: string;
  valor: string;
  detalhe: string;
  tom?: Exclude<Tom, "neutro">;
  /** Com href, o cartão inteiro abre a tela de onde o número vem. */
  href?: string;
}) {
  const cores = tom ? TOM_SUAVE[tom] : "bg-superficie";
  return (
    <div className={`relevo relative min-w-0 rounded-2xl border border-borda p-4 ${cores} ${href ? "hover:border-borda-forte" : ""}`}>
      <p className={`text-[13px] font-medium ${tom ? "" : "text-texto-suave"}`}>{href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-2xl">{rotulo} <span aria-hidden="true">→</span></Link> : rotulo}</p>
      <p className="numeros mt-1.5 font-titulo text-[24px] leading-tight font-bold tracking-tight text-texto">{valor}</p>
      <p className={`mt-1.5 text-xs ${tom ? "" : "text-texto-suave"}`}>{detalhe}</p>
    </div>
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
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-texto-suave">{sobretitulo}</div>
        <h1 className="mt-0.5 text-[24px] leading-tight font-extrabold sm:text-[28px] moderno:text-[28px] moderno:tracking-tight sm:moderno:text-[30px]">{titulo}</h1>
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  );
}
