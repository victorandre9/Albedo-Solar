import Link from "next/link";
import { Selo } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import type { Perfil } from "@/lib/perfis";
import { podeAcessarModulo, temPerfil } from "@/lib/permissoes";
import type { visaoExecutiva } from "@/servicos/diretoria";
import { Anel, DestaqueMeta } from "./Metas";
import { RitmoDoMes, Titulo } from "./PainelMetasComercial";
import { nomeMes } from "./PainelOperacao";
import { hrefDetalhe } from "@/lib/detalhe";

type Visao = Awaited<ReturnType<typeof visaoExecutiva>>;
const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const curto = (c: number) => {
  const r = c / 100;
  return Math.abs(r) >= 1000 ? `R$ ${(r / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : formatarCentavos(c);
};
const mesCurto = (m: string) => nomeMes(m).split(" ")[0].slice(0, 3);

export function AbasPainel({ atual, perfis }: { atual: string; perfis: readonly Perfil[] }) {
  const abas = [
    ...(temPerfil(perfis, "DONO", "FINANCEIRO") ? [{ href: "/painel/executivo", rotulo: perfis.includes("DONO") ? "Gestão da empresa" : "Visão executiva" }] : []),
    { href: "/painel", rotulo: "Indicadores do período" },
    ...(perfis.includes("DONO") ? [{ href: "/painel/metas", rotulo: "Metas da empresa" }] : []),
  ];
  if (abas.length < 2) return null;
  return (
    <nav aria-label="Seções do painel" className="flex flex-wrap gap-2">
      {abas.map((a) => (
        <Link key={a.href} href={a.href} aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${a.href === atual ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}

function Kpi({ titulo, valor, detalhe, selo, anel, href }: { titulo: string; valor: string; detalhe: string; selo?: { texto: string; tom: "primaria" | "perigo" | "neutro" | "destaque" | "secundaria" }; anel?: number | null; href?: string }) {
  return (
    <article className={`relevo relative flex min-w-0 items-center justify-between gap-3 rounded-3xl border border-borda bg-superficie p-5 ${href ? "hover:border-borda-forte hover:bg-fundo" : ""}`}>
      <div className="flex min-w-0 flex-col gap-1">
        <header className="flex flex-wrap items-center gap-2">
          <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-3xl">{titulo}</Link> : titulo}</h3>
          {selo && <Selo tom={selo.tom}>{selo.texto}</Selo>}
        </header>
        <p className="numeros font-titulo text-[26px] leading-tight font-extrabold tracking-tight">{valor}</p>
        <p className="text-xs text-texto-suave">{detalhe}</p>
        {href && <span aria-hidden="true" className="text-[12px] font-semibold text-primaria-texto underline">Ver de onde vem →</span>}
      </div>
      {anel != null && <Anel pct={anel} tamanho={64} />}
    </article>
  );
}

export function PainelExecutivo({ v, perfis }: { v: Visao; perfis: readonly Perfil[] }) {
  const pode = (slug: string) => podeAcessarModulo(perfis, slug);
  const r = v.resultado;
  const maior = Math.max(1, ...v.serie.flatMap((s) => [s.receitaCentavos, s.custoCentavos]));
  const maiorFluxo = Math.max(1, ...v.fluxo.flatMap((f) => [f.entradasCentavos, f.saidasCentavos]));
  return (
    <>
      <RitmoDoMes dias={v.dias} />
      <DestaqueMeta titulo="Vendas fechadas no mês" progresso={v.vendas} dinheiro legenda="de meta de vendas da empresa" href={perfis.includes("DONO") ? hrefDetalhe("VENDAS", v.mes) : undefined} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <Kpi titulo="Receita reconhecida" href={hrefDetalhe("RECEITA", v.mes)} valor={formatarCentavos(r.receitaCentavos)}
          detalhe="Serviços concluídos, obras entregues, contratos e laudos (não é dinheiro recebido)"
          selo={r.variacaoReceita == null ? undefined : { texto: `${r.variacaoReceita >= 0 ? "+" : ""}${Math.round(r.variacaoReceita * 100)}% ${r.comparacaoParcial ? "sobre os mesmos dias do mês anterior" : "sobre o mês anterior"}`, tom: r.variacaoReceita >= 0 ? "primaria" : "perigo" }} />
        <Kpi titulo="Margem do mês" href={hrefDetalhe("MARGEM", v.mes)} valor={pct(r.margem)} detalhe={`Custo de ${formatarCentavos(r.custoCentavos)} no mês`} anel={r.margem} />
        <Kpi titulo="Mensalidades de contratos" href={pode("contratos") ? "/contratos" : undefined} valor={formatarCentavos(v.recorrente.mensalCentavos)} detalhe={`${v.recorrente.contratos} contrato(s) de manutenção ativos hoje`} />
        <Kpi titulo="Obras em andamento" href={pode("projetos") ? "/projetos" : undefined} valor={formatarCentavos(v.obras.carteiraCentavos)} detalhe={`Valor contratado de ${v.obras.ativas} obra(s)`}
          selo={v.obras.atrasadas ? { texto: `${v.obras.atrasadas} atrasada(s)`, tom: "perigo" } : { texto: "Em dia", tom: "primaria" }} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section aria-labelledby="resultado" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
          <Titulo id="resultado" detalhe="Últimos 3 meses, gerencial; mês atual até hoje">Receita × custo</Titulo>
          <ul className="flex h-56 items-end justify-around gap-6 border-b border-borda px-2">
            {v.serie.map((s) => (
              <li key={s.mes} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <Link prefetch={false} href={hrefDetalhe("MARGEM", s.mes)} aria-label={`Margem de ${nomeMes(s.mes)}: ${pct(s.margem)}. Ver de onde vem`} className="inline-flex min-h-8 items-center"><Selo tom={s.margem != null && s.margem >= s.metaMargem ? "primaria" : "destaque"}>{pct(s.margem)}</Selo></Link>
                <div className="flex h-full w-full max-w-36 items-end justify-center gap-1.5">
                  <Link prefetch={false} href={hrefDetalhe("RECEITA", s.mes)} aria-label={`Receita de ${nomeMes(s.mes)}: ver de onde vem`} className="flex h-full w-1/2 flex-col justify-end rounded-t-lg hover:bg-fundo"><span className="numeros mb-1 text-center text-[11px] font-bold">{curto(s.receitaCentavos)}</span><div className="rounded-t-lg bg-primaria" style={{ height: `${(s.receitaCentavos / maior) * 78}%`, minHeight: s.receitaCentavos ? 4 : 0 }} /></Link>
                  <Link prefetch={false} href={hrefDetalhe("DESPESAS", s.mes)} aria-label={`Custo de ${nomeMes(s.mes)}: ver de onde vem`} className="flex h-full w-1/2 flex-col justify-end rounded-t-lg hover:bg-fundo"><span className="numeros mb-1 text-center text-[11px] font-bold text-texto-suave">{curto(s.custoCentavos)}</span><div className="rounded-t-lg bg-perigo/80" style={{ height: `${(s.custoCentavos / maior) * 78}%`, minHeight: s.custoCentavos ? 4 : 0 }} /></Link>
                </div>
              </li>
            ))}
          </ul>
          <ul className="-mt-2 flex justify-around gap-6 px-2" aria-hidden="true">
            {v.serie.map((s) => <li key={s.mes} className="flex-1 text-center text-xs font-semibold">{mesCurto(s.mes)}</li>)}
          </ul>
          <p className="flex gap-4 text-xs text-texto-suave">
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-3 rounded bg-primaria" /> Receita</span>
            <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-3 rounded bg-perigo/80" /> Custo</span>
            <span>Selo: margem do mês</span>
          </p>
        </section>

        <section aria-labelledby="fluxo" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
          <Titulo id="fluxo" detalhe="Contas lançadas, contratos, serviços agendados e obras">Estimativa de caixa</Titulo>
          <ul className="flex flex-col gap-4">
            {v.fluxo.map((f) => (
              <li key={f.rotulo} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">Próximos {f.rotulo}</span>
                  <Selo tom={f.saldoCentavos >= 0 ? "primaria" : "perigo"}>Saldo {formatarCentavos(f.saldoCentavos)}</Selo>
                </div>
                <div className="grid grid-cols-[5.5rem_1fr_7rem] items-center gap-2 text-xs">
                  <span className="text-texto-suave">Entradas</span>
                  <div className="h-2.5 rounded-full bg-fundo"><div className="h-full rounded-full bg-primaria" style={{ width: `${(f.entradasCentavos / maiorFluxo) * 100}%` }} /></div>
                  <span className="numeros text-right font-bold">{formatarCentavos(f.entradasCentavos)}</span>
                  <span className="text-texto-suave">Saídas</span>
                  <div className="h-2.5 rounded-full bg-fundo"><div className="h-full rounded-full bg-perigo/80" style={{ width: `${(f.saidasCentavos / maiorFluxo) * 100}%` }} /></div>
                  <span className="numeros text-right font-bold">{formatarCentavos(f.saidasCentavos)}</span>
                </div>
                <p className="numeros text-[11px] text-texto-suave">
                  Entradas: contas {curto(f.entradasCentavos - f.contratosCentavos - f.servicosCentavos - f.obrasCentavos)} · contratos {curto(f.contratosCentavos)} · serviços agendados {curto(f.servicosCentavos)} · obras {curto(f.obrasCentavos)}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-texto-suave">Entradas: contas a receber, {formatarCentavos(v.recorrente.mensalCentavos)} por mês de contratos, serviços já agendados e obras a entregar. Saídas: contas a pagar e, nos primeiros 30 dias, comissões liberadas.</p>
        </section>
      </div>

      <section aria-labelledby="vencidas" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
        <Titulo id="vencidas" detalhe="Em aberto com vencimento já passado">Contas vencidas e pendências</Titulo>
        <dl className="numeros grid gap-3 md:grid-cols-3">
          {([
            ["A receber vencidas", v.vencidas.receber.valorCentavos, `${v.vencidas.receber.quantidade} lançamento(s) para cobrar`, v.vencidas.receber.quantidade ? "perigo" : "primaria"],
            ["A pagar vencidas", v.vencidas.pagar.valorCentavos, `${v.vencidas.pagar.quantidade} lançamento(s) em atraso`, v.vencidas.pagar.quantidade ? "perigo" : "primaria"],
            ["Comissões a pagar", v.vencidas.comissoesCentavos, "Liberadas aos vendedores, ainda não pagas", v.vencidas.comissoesCentavos ? "destaque" : "primaria"],
          ] as const).map(([rot, val, det, tom]) => (
            <div key={rot} className="relative rounded-2xl bg-fundo p-4 hover:bg-borda/40">
              <dt className="flex items-center justify-between gap-2 text-xs text-texto-suave"><Link prefetch={false} href={rot === "A receber vencidas" ? "/financeiro/inadimplencia" : "/financeiro"} className="after:absolute after:inset-0 after:rounded-2xl">{rot}</Link><Selo tom={tom}>{tom === "primaria" ? "Em dia" : "Atenção"}</Selo></dt>
              <dd className="mt-1 font-titulo text-2xl font-extrabold">{formatarCentavos(val)}</dd>
              <dd className="text-xs text-texto-suave">{det}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm"><Link prefetch={false} href="/financeiro" className="font-semibold underline">Abrir o financeiro</Link> <span className="text-texto-suave">para baixar pagamentos e lançar contas.</span></p>
      </section>
    </>
  );
}
