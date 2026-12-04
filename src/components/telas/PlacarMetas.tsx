import Link from "next/link";
import { Selo } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import { lerIndicador, type TomLeitura } from "@/lib/metas-calculo";
import { ROTULO_AREA, type Area, type ItemPlacar, type placar, type Unidade } from "@/servicos/placar";
import { hrefDetalhe } from "@/lib/detalhe";
import { nomeMes } from "./PainelOperacao";

type Placar = Awaited<ReturnType<typeof placar>>;

const BARRA: Record<TomLeitura, string> = { secundaria: "bg-secundaria", primaria: "bg-primaria", destaque: "bg-destaque", perigo: "bg-perigo", neutro: "bg-texto-suave/40" };
const mesCurto = (m: string) => nomeMes(m).split(" ")[0].slice(0, 3);

/** Valor na unidade do indicador; `curto` abrevia milhares de reais (para rótulos de gráfico). */
export function formatarUnidade(v: number | null, u: Unidade, curto = false) {
  if (v == null) return "—";
  if (u === "PCT") return `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  if (u === "QTD") return Math.round(v).toLocaleString("pt-BR");
  if (curto && Math.abs(v) >= 100_000) return `R$ ${(v / 100_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return formatarCentavos(Math.round(v));
}

/** Leitura de cada mês da série (meses fechados contam inteiros). */
function leituras(item: ItemPlacar) {
  return item.serie.map((s, i) =>
    i === item.serie.length - 1 ? item.atual : lerIndicador({ meta: s.meta, realizado: s.realizado, sentido: item.sentido, acumula: item.acumula, fracaoMes: 1 }),
  );
}

export { hrefDetalhe };

// Escala: o maior valor ocupa 76% da altura, sobrando espaço para o rótulo acima da barra e da linha.
const TOPO = 76;
const ALTURA_ROTULO = 13;

/** Colunas do realizado mês a mês com a linha tracejada da meta (ou do teto). Cada coluna abre o detalhe do mês. */
function GraficoSerie({ item }: { item: ItemPlacar }) {
  const ls = leituras(item);
  const maior = Math.max(1e-9, ...item.serie.flatMap((s) => [Math.abs(s.realizado ?? 0), s.meta ?? 0]));
  const pos = (v: number | null) => Math.max(0, Math.min(TOPO, ((v ?? 0) / maior) * TOPO));
  const ultimo = item.serie.length - 1;
  const palavraMeta = item.sentido === "MENOR" ? "teto" : "meta";
  return (
    <div className="flex flex-col gap-1">
      <ul className="flex h-32 items-end gap-3 border-b border-borda">
        {item.serie.map((s, i) => {
          const barra = pos(s.realizado);
          const linha = s.meta != null ? pos(s.meta) : null;
          // Rótulo fica logo acima da barra; se a linha da meta passaria por ele, sobe para cima da linha.
          const cruza = linha != null && linha >= barra - 4 && linha <= barra + ALTURA_ROTULO + 2;
          const rotulo = cruza ? Math.max(barra, linha!) + 4 : barra + 2;
          return (
            <li key={s.mes} className="relative h-full flex-1">
              <Link prefetch={false} href={hrefDetalhe(item.chave, s.mes)} className="group absolute inset-0 block rounded-t-md outline-offset-2 hover:bg-fundo"
                aria-label={`${nomeMes(s.mes)}: ${formatarUnidade(s.realizado, item.unidade)}${s.meta != null ? `, ${palavraMeta} ${formatarUnidade(s.meta, item.unidade)}` : ", sem meta"}${i === ultimo ? " (mês em andamento)" : ""}. Ver de onde vem.`}>
                <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 mx-auto w-full max-w-12 rounded-t-md transition-[filter] group-hover:brightness-95 ${BARRA[ls[i].tom]} ${i === ultimo ? "" : "opacity-80"}`}
                  style={{ height: `${barra}%`, minHeight: s.realizado ? 3 : 0 }} />
                {linha != null && <span aria-hidden="true" className="absolute inset-x-0 border-t-2 border-dashed border-texto/60" style={{ bottom: `${linha}%` }} />}
                <span aria-hidden="true" className="numeros absolute inset-x-0 text-center text-[10.5px] leading-none font-bold" style={{ bottom: `${rotulo}%` }}>
                  <span className="rounded bg-superficie/90 px-1">{formatarUnidade(s.realizado, item.unidade, true)}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="flex gap-3 text-center text-[11px] font-semibold text-texto-suave" aria-hidden="true">
        {item.serie.map((s, i) => <li key={s.mes} className="flex-1">{mesCurto(s.mes)}{i === ultimo ? " (atual)" : ""}</li>)}
      </ul>
    </div>
  );
}

export function CartaoPlacar({ item }: { item: ItemPlacar }) {
  const a = item.atual;
  const palavraMeta = item.sentido === "MENOR" ? "Teto" : "Meta";
  const esperadoTexto = a.esperado != null && item.acumula && a.esperado !== a.meta
    ? `${item.sentido === "MENOR" ? "Limite até hoje" : "Esperado até hoje"}: ${formatarUnidade(a.esperado, item.unidade)}`
    : null;
  const mes = item.serie[item.serie.length - 1].mes;
  return (
    <article className="relevo flex min-w-0 flex-col gap-3 rounded-3xl border border-borda bg-superficie p-4">
      <Link prefetch={false} href={hrefDetalhe(item.chave, mes)} className="-m-2 flex flex-col gap-3 rounded-2xl p-2 hover:bg-fundo">
        <header className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{item.rotulo}</h4>
            <p className="text-[11.5px] text-texto-suave">{item.detalhe}</p>
          </div>
          <Selo tom={a.tom}>{a.situacao}</Selo>
        </header>
        <div className="flex items-baseline justify-between gap-2">
          <p className="numeros font-titulo text-[24px] leading-tight font-extrabold tracking-tight">{formatarUnidade(a.realizado, item.unidade)}</p>
          <p className="numeros text-right text-[12.5px] text-texto-suave">
            {a.meta != null ? <>{palavraMeta} <b className="text-texto">{formatarUnidade(a.meta, item.unidade)}</b>{a.pct != null && <> · {Math.round(a.pct * 100)}%</>}</> : "Sem meta no mês"}
          </p>
        </div>
        {a.meta != null && (
          <div className="relative h-2 w-full rounded-full bg-fundo shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)]" aria-hidden="true">
            <div className={`h-full rounded-full ${BARRA[a.tom]}`} style={{ width: `${Math.max((a.pct ?? 0) > 0 ? 3 : 0, Math.min(100, (a.pct ?? 0) * 100))}%` }} />
            {esperadoTexto && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-superficie bg-texto" style={{ left: `${Math.min(100, ((a.esperado ?? 0) / a.meta) * 100)}%` }} />}
          </div>
        )}
        {esperadoTexto && <p className="numeros -mt-1 text-[11.5px] text-texto-suave">● {esperadoTexto}</p>}
        <span className="text-[12px] font-semibold text-primaria-texto underline">Ver de onde vem →</span>
      </Link>
      <GraficoSerie item={item} />
    </article>
  );
}

export type SituacaoPlacar = "todas" | "bem" | "atencao" | "fora";
export const SITUACOES_PLACAR: readonly SituacaoPlacar[] = ["todas", "bem", "atencao", "fora"];
const NOME_SITUACAO: Record<SituacaoPlacar, string> = { todas: "Metas acompanhadas", bem: "No caminho", atencao: "Atenção", fora: "Fora da meta" };

/** Metas com meta e dados no mês, na situação pedida (mesma regra da contagem do resumo). */
export function filtrarPorSituacao(itens: ItemPlacar[], s: SituacaoPlacar): ItemPlacar[] {
  const com = itens.filter((i) => i.atual.meta != null && i.atual.realizado != null);
  if (s === "bem") return com.filter((i) => i.atual.tom === "secundaria" || i.atual.tom === "primaria");
  if (s === "atencao") return com.filter((i) => i.atual.tom === "destaque");
  if (s === "fora") return com.filter((i) => i.atual.tom === "perigo");
  return com;
}

/**
 * Contagem por situação: quantas metas estão bem, em atenção e fora.
 * Com `href`, cada quadrado abre a lista dessas metas logo abaixo (`?situacao=`).
 */
export function ResumoPlacar({ p, href, situacao }: { p: Placar; href?: string; situacao?: SituacaoPlacar }) {
  const com = filtrarPorSituacao(p.itens, "todas");
  const bem = filtrarPorSituacao(p.itens, "bem").length;
  const atencao = filtrarPorSituacao(p.itens, "atencao").length;
  const fora = filtrarPorSituacao(p.itens, "fora").length;
  const caixas: { chave: SituacaoPlacar; valor: number; detalhe: string; cor: string }[] = [
    { chave: "todas", valor: com.length, detalhe: `${p.itens.length - com.length} indicador(es) sem meta ou sem dados`, cor: "bg-texto-suave/40" },
    { chave: "bem", valor: bem, detalhe: "Batidas, no ritmo ou dentro do teto", cor: "bg-primaria" },
    { chave: "atencao", valor: atencao, detalhe: "Abaixo do ritmo ou no limite do teto", cor: "bg-destaque" },
    { chave: "fora", valor: fora, detalhe: "Agir agora", cor: "bg-perigo" },
  ];
  const link = (s: SituacaoPlacar) => `${href}${href?.includes("?") ? "&" : "?"}situacao=${s}#metas-filtradas`;
  return (
    <section aria-label="Resumo das metas" className="relevo overflow-hidden rounded-3xl border border-borda bg-superficie">
      <div aria-hidden="true" className="fundo-marca h-1" />
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-titulo text-lg font-extrabold tracking-tight">Placar de metas da empresa</h2>
          <p className="text-xs text-texto-suave">{p.areas.map((a) => ROTULO_AREA[a]).join(" · ")}</p>
        </div>
        {com.length > 0 && (
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-fundo" role="img" aria-label={`${bem} no caminho, ${atencao} em atenção, ${fora} fora da meta`}>
            <div className="bg-primaria" style={{ width: `${(bem / com.length) * 100}%` }} />
            <div className="bg-destaque" style={{ width: `${(atencao / com.length) * 100}%` }} />
            <div className="bg-perigo" style={{ width: `${(fora / com.length) * 100}%` }} />
          </div>
        )}
        <dl className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-4">
          {caixas.map((c) => {
            const ativo = situacao === c.chave;
            return (
              <div key={c.chave} className={`relative min-w-0 rounded-2xl p-3.5 transition-colors ${ativo ? "fundo-selecao" : "bg-fundo"} ${href ? "hover:brightness-[0.97]" : ""}`}>
                <dt className="flex items-center gap-2 text-xs font-semibold text-texto-suave">
                  <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${c.cor}`} />
                  {href ? (
                    <Link prefetch={false} href={link(c.chave)} aria-current={ativo ? "true" : undefined} className="after:absolute after:inset-0 after:rounded-2xl">
                      {NOME_SITUACAO[c.chave]} <span aria-hidden="true">→</span>
                    </Link>
                  ) : NOME_SITUACAO[c.chave]}
                </dt>
                <dd className="numeros font-titulo text-3xl font-extrabold">{c.valor}</dd>
                <dd className="text-[11.5px] text-texto-suave">{c.detalhe}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}

/** Lista das metas na situação escolhida no resumo, com o cartão de cada uma (que abre de onde vem o número). */
export function MetasFiltradas({ p, situacao, limpar }: { p: Placar; situacao: SituacaoPlacar; limpar: string }) {
  const itens = filtrarPorSituacao(p.itens, situacao);
  return (
    <section id="metas-filtradas" aria-labelledby="metas-filtradas-titulo" className="flex scroll-mt-24 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="metas-filtradas-titulo" className="font-titulo text-lg font-extrabold tracking-tight">{NOME_SITUACAO[situacao]}: {itens.length} meta(s)</h2>
        <Link prefetch={false} href={limpar} className="inline-flex min-h-11 items-center text-sm font-semibold text-primaria-texto underline">Fechar lista</Link>
      </div>
      {itens.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
          {itens.map((i) => <CartaoPlacar key={i.chave} item={i} />)}
        </div>
      ) : (
        <p className="rounded-2xl border border-borda bg-superficie p-4 text-sm text-texto-suave">Nenhuma meta nessa situação no mês.</p>
      )}
    </section>
  );
}

const LINK_AREA: Record<Area, { href: string; rotulo: string }> = {
  FINANCEIRO: { href: "/financeiro", rotulo: "Abrir o financeiro" },
  COMERCIAL: { href: "/comercial/desempenho", rotulo: "Desempenho comercial" },
  OPERACAO: { href: "/ordens-de-servico/desempenho", rotulo: "Desempenho da operação" },
  DESPERDICIO: { href: "/frota", rotulo: "Frota e estoque" },
};

/** Metas de uma área: um cartão com gráfico por indicador. */
export function PlacarArea({ p, area, link = true, linkFerramentas = false }: { p: Placar; area: Area; link?: boolean; linkFerramentas?: boolean }) {
  const itens = p.itens.filter((i) => i.area === area);
  if (!itens.length) return null;
  const id = `placar-${area.toLowerCase()}`;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="font-titulo text-lg font-extrabold tracking-tight">{ROTULO_AREA[area]}: realizado × meta</h2>
        <p className="text-xs text-texto-suave">
          Últimos 3 meses · linha tracejada = {area === "DESPERDICIO" ? "teto" : "meta"}
          {link && <> · <Link prefetch={false} className="font-semibold text-texto underline" href={LINK_AREA[area].href}>{LINK_AREA[area].rotulo}</Link></>}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-4">
        {itens.map((i) => <CartaoPlacar key={i.chave} item={i} />)}
      </div>
      {area === "DESPERDICIO" && p.desperdicio && <ComposicaoDesperdicio d={p.desperdicio} mes={p.mes} linkFerramentas={linkFerramentas} />}
    </section>
  );
}

function ComposicaoDesperdicio({ d, mes, linkFerramentas }: { d: NonNullable<Placar["desperdicio"]>; mes: string; linkFerramentas: boolean }) {
  const partes = [
    { rotulo: "Retrabalho (garantia)", valor: d.retrabalhoCentavos, detalhe: `${d.retornos} retorno(s) no mês: material e horas refeitas`, cor: "bg-perigo" },
    { rotulo: "Perdas de estoque", valor: d.perdasEstoqueCentavos, detalhe: "Ajustes de inventário para menos", cor: "bg-destaque" },
    { rotulo: "Frota evitável", valor: d.frotaEvitavelCentavos, detalhe: "Avarias, corretivas e multas", cor: "bg-secundaria" },
  ];
  const total = partes.reduce((s, x) => s + x.valor, 0);
  return (
    <article className="relevo flex flex-col gap-3 rounded-3xl border border-borda bg-superficie p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">De onde vem o desperdício do mês</h3>
        <p className="numeros text-sm font-bold">{formatarCentavos(total)}</p>
      </header>
      {total > 0 && (
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-fundo" aria-hidden="true">
          {partes.map((x) => <div key={x.rotulo} className={x.cor} style={{ width: `${(x.valor / total) * 100}%` }} />)}
        </div>
      )}
      <dl className="grid grid-cols-1 gap-3 md:grid-cols-4">
        {partes.map((x) => (
          <div key={x.rotulo} className="relative -m-2 rounded-2xl p-2 hover:bg-fundo">
            <dt className="flex items-center gap-2 text-xs font-semibold text-texto-suave"><span aria-hidden="true" className={`size-2.5 rounded-full ${x.cor}`} />
              <Link prefetch={false} href={`${hrefDetalhe("DESPERDICIO", mes)}#grupos`} className="after:absolute after:inset-0">{x.rotulo}</Link></dt>
            <dd className="numeros text-lg font-extrabold">{formatarCentavos(x.valor)}</dd>
            <dd className="text-[11.5px] text-texto-suave">{x.detalhe}</dd>
          </div>
        ))}
        <div className={linkFerramentas ? "relative -m-2 rounded-2xl p-2 hover:bg-fundo" : ""}>
          <dt className="text-xs font-semibold text-texto-suave">
            {linkFerramentas ? <Link prefetch={false} href="/ferramentas" className="after:absolute after:inset-0">Ferramentas avariadas ou perdidas <span aria-hidden="true">→</span></Link> : "Ferramentas avariadas ou perdidas"}
          </dt>
          <dd className="numeros text-lg font-extrabold">{d.ferramentasPerdidas}</dd>
          <dd className="text-[11.5px] text-texto-suave">Devoluções com ocorrência no mês</dd>
        </div>
      </dl>
    </article>
  );
}
