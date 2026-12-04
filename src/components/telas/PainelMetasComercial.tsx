import { hrefDetalhe } from "@/lib/detalhe";
import Link from "next/link";
import { Selo } from "@/components/ui/primitivos";
import type { DesempenhoVendedor, painelComercial } from "@/servicos/desempenho";
import type { DiasUteis } from "@/lib/metas-calculo";
import { BarraMeta, CartaoMetaVisual, CartaoNumero, DestaqueMeta, GradeMetas, SITUACAO, faixaPct, formatarValor } from "./Metas";
import { formatarCentavos } from "@/lib/dinheiro";
import { formatarKwp } from "@/lib/formato";

const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const minutos = (m: number | null) => (m == null ? "—" : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`);

export function RitmoDoMes({ dias }: { dias: DiasUteis }) {
  const f = dias.total ? dias.decorridos / dias.total : 0;
  return (
    <div className="relevo flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-borda bg-superficie px-4 py-3">
      <div className="flex min-w-48 flex-1 items-center gap-3">
        <span className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">Mês</span>
        <div className="h-1.5 flex-1 rounded-full bg-fundo" role="img" aria-label={`${Math.round(f * 100)}% do mês decorrido`}>
          <div className="h-full rounded-full bg-secundaria" style={{ width: `${f * 100}%` }} />
        </div>
      </div>
      <p className="numeros text-sm"><b>{dias.decorridos}</b> <span className="text-texto-suave">de {dias.total} dias úteis</span> · <b>{dias.restantes}</b> <span className="text-texto-suave">restantes</span></p>
      <p className="flex items-center gap-1.5 text-xs text-texto-suave"><span aria-hidden="true" className="size-2.5 rounded-full border-2 border-superficie bg-texto ring-1 ring-borda" /> esperado até hoje</p>
    </div>
  );
}

export const iniciais = (nome: string) => nome.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

/** Dashboard do vendedor (externo ou interno). */
export function PainelVendedor({ d, dias, mes }: { d: DesempenhoVendedor; dias: DiasUteis; mes: string }) {
  const [principal, ...outros] = [...d.cartoes].sort((x, y) => (x.dinheiro === y.dinheiro ? 0 : x.dinheiro ? -1 : 1));
  const ver = (indicador: string) => (DETALHE_EMPRESA[indicador] ? hrefDetalhe(DETALHE_EMPRESA[indicador]!, mes, { pessoa: d.id }) : undefined);
  return (
    <section aria-label={`Metas de ${d.nome}`} className="flex flex-col gap-4">
      <RitmoDoMes dias={dias} />
      {principal && <DestaqueMeta titulo={principal.titulo} progresso={principal.progresso} dinheiro={principal.dinheiro} href={ver(principal.indicador)} />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {outros.map((c) => <CartaoMetaVisual key={c.indicador} titulo={c.titulo} progresso={c.progresso} dinheiro={c.dinheiro} href={ver(c.indicador)} />)}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <CartaoNumero href={ver("PROPOSTAS")} titulo="Taxa de fechamento" valor={pct(d.taxaFechamento)} detalhe="Propostas enviadas no mês que viraram venda" pct={d.taxaFechamento} />
        {d.tipo === "INTERNO" && (
          <>
            <CartaoNumero href="/comercial" titulo="Comparecimento" valor={pct(d.comparecimento)} detalhe="Visitas agendadas por você que aconteceram" pct={d.comparecimento} />
            <CartaoNumero href="/comercial" titulo="Tempo de resposta ao lead" valor={minutos(d.respostaLeadMin)} detalhe={d.respostaNoPrazo == null ? "Sem leads respondidos no mês" : `${pct(d.respostaNoPrazo)} dentro do prazo`} pct={d.respostaNoPrazo} />
          </>
        )}
      </div>
    </section>
  );
}

type Painel = Awaited<ReturnType<typeof painelComercial>>;

export function Titulo({ id, children, detalhe }: { id: string; children: React.ReactNode; detalhe?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id={id} className="font-titulo text-xl font-extrabold tracking-tight">{children}</h2>
      {detalhe && <p className="text-sm text-texto-suave">{detalhe}</p>}
    </div>
  );
}

/** Célula da tabela da equipe: realizado/meta e % com a cor da situação. */
function Celula({ c, nome, href }: { c: DesempenhoVendedor["cartoes"][number] | undefined; nome: string; href?: string }) {
  if (!c) return <td className="px-3 py-3.5 text-texto-suave">—</td>;
  const s = SITUACAO[c.progresso.situacao];
  return (
    <td className="relative min-w-36 px-3 py-3.5 hover:bg-fundo">
      <div className="flex items-center gap-2">
        <span className="numeros font-bold">{href ? <Link prefetch={false} href={href} aria-label={`${c.titulo} de ${nome}: ver de onde vem`} className="after:absolute after:inset-0">{formatarValor(c.progresso.realizado, c.dinheiro)}</Link> : formatarValor(c.progresso.realizado, c.dinheiro)}</span>
        {c.progresso.meta > 0 && <span className="numeros text-xs text-texto-suave">/ {formatarValor(c.progresso.meta, c.dinheiro)}</span>}
      </div>
      {c.progresso.meta > 0 ? (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="min-w-0 flex-1"><BarraMeta progresso={c.progresso} rotulo={`${c.titulo} de ${nome}`} fina /></div>
          <span className="numeros shrink-0 text-xs font-bold whitespace-nowrap" title={s.rotulo}><span aria-hidden="true" className={`mr-1 inline-block size-1.5 rounded-full align-middle ${faixaPct(c.progresso.pct).barra}`} />{Math.round((c.progresso.pct ?? 0) * 100)}%<span className="sr-only"> · {s.rotulo}</span></span>
        </div>
      ) : <span className="text-xs text-texto-suave">sem meta</span>}
    </td>
  );
}

/** Dashboard do gestor comercial e da diretoria. */
/** Etapa do funil → onde estão os registros. */
function hrefFunil(etapa: string, mes: string) {
  const e = etapa.toLowerCase();
  if (e.includes("visita")) return hrefDetalhe("VISITAS", mes);
  if (e.includes("proposta")) return hrefDetalhe("PROPOSTAS", mes);
  if (e.includes("venda") || e.includes("fech")) return hrefDetalhe("CONTRATOS", mes);
  return "/comercial/leads";
}

/** Cartões da meta da empresa que têm detalhe no placar. */
const DETALHE_EMPRESA: Record<string, string | undefined> = { FATURAMENTO: "VENDAS", CONTRATOS: "CONTRATOS", PROPOSTAS: "PROPOSTAS", VISITAS: "VISITAS" };

export function PainelGestorComercial({ p }: { p: Painel }) {
  const externos = p.vendedores.filter((v) => v.tipo === "EXTERNO");
  const visitas = (v: DesempenhoVendedor) => v.cartoes.find((c) => c.indicador === "VISITAS")!.progresso;
  const maiorVisitas = Math.max(1, ...externos.map((v) => Math.max(visitas(v).meta, visitas(v).realizado)));
  const fat = (v: DesempenhoVendedor) => v.cartoes.find((c) => c.indicador === "FATURAMENTO")?.progresso.pct ?? 0;
  const equipe = [...p.vendedores].sort((a, b) => fat(b) - fat(a));
  const colunas = ["VISITAS", "PROPOSTAS", "CONTRATOS", "AGENDAMENTOS"] as const;
  const [faturamento, ...outros] = p.empresa.filter((e) => e.indicador !== "AGENDAMENTOS");
  const topo = Math.max(1, p.funil[0]?.quantidade ?? 1);
  const maiorPerda = Math.max(1, ...p.perdas.leads.map((x) => x.quantidade), ...p.perdas.orcamentos.map((x) => x.quantidade));
  return (
    <>
      <section aria-labelledby="meta-empresa" className="flex flex-col gap-4">
        <Titulo id="meta-empresa" detalhe="Soma das metas de todos os vendedores">Meta da empresa</Titulo>
        <RitmoDoMes dias={p.dias} />
        <DestaqueMeta titulo={faturamento.titulo} progresso={faturamento.progresso} dinheiro legenda="de meta da empresa no mês" href={hrefDetalhe("VENDAS", p.mes)} />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {outros.map((e) => <CartaoMetaVisual key={e.indicador} titulo={e.titulo} progresso={e.progresso} dinheiro={e.dinheiro} href={DETALHE_EMPRESA[e.indicador] ? hrefDetalhe(DETALHE_EMPRESA[e.indicador]!, p.mes) : undefined} />)}
        </div>
      </section>

      <section aria-labelledby="saude-funil" className="flex flex-col gap-4">
        <Titulo id="saude-funil" detalhe="Valor que ainda pode virar venda e a velocidade do fechamento">Saúde das vendas</Titulo>
        <GradeMetas>
          <CartaoNumero href="/comercial/orcamentos?f=ENVIADO" titulo="Propostas em aberto" valor={formatarCentavos(p.saude.valorAbertoCentavos)} detalhe={`${p.saude.propostasAbertas} aguardando o cliente · ${p.saude.propostasParadas} há mais de ${p.saude.diasPropostaParada} dias`} />
          <CartaoNumero href={hrefDetalhe("VENDAS", p.mes)} titulo="Ticket médio" valor={p.saude.ticketMedioCentavos == null ? "—" : formatarCentavos(p.saude.ticketMedioCentavos)} detalhe="Vendas em R$ ÷ quantidade de vendas no mês" />
          <CartaoNumero href={hrefDetalhe("VENDAS", p.mes)} titulo="Ciclo de venda" valor={p.saude.cicloVendaDias == null ? "—" : `${Math.round(p.saude.cicloVendaDias)} dias`} detalhe="Mediana do envio da proposta ao aceite" />
          <CartaoNumero href={hrefDetalhe("VENDAS", p.mes)} titulo="Potência solar vendida" valor={formatarKwp(p.saude.kwpVendidos)} detalhe="Soma dos kWp das propostas aprovadas no mês" />
          <CartaoNumero href={hrefDetalhe("PROPOSTAS", p.mes)} titulo="Proposta → venda" valor={p.saude.conversao == null ? "—" : `${Math.round(p.saude.conversao * 100)}%`} detalhe="Vendas fechadas ÷ propostas enviadas no mês" pct={p.saude.conversao} />
        </GradeMetas>
      </section>

      <section aria-labelledby="por-vendedor" className="relevo overflow-hidden rounded-3xl border border-borda bg-superficie">
        <div className="px-6 pt-5 pb-3"><Titulo id="por-vendedor" detalhe="Ordenado pelas vendas em relação à meta">Equipe</Titulo></div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Metas por vendedor">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-y border-borda bg-fundo/70 text-left text-[11px] tracking-[0.08em] text-texto-suave uppercase">
                <th className="py-2.5 pr-3 pl-6 font-bold">Vendedor</th>
                <th className="px-3 font-bold">Vendas (R$)</th>
                <th className="px-3 font-bold">Visitas</th>
                <th className="px-3 font-bold">Propostas</th>
                <th className="px-3 font-bold">Contratos</th>
                <th className="px-3 font-bold">Agendamentos</th>
                <th className="pr-6 pl-3 text-right font-bold">Fechamento</th>
              </tr>
            </thead>
            <tbody>
              {equipe.map((v, n) => {
                const f = v.cartoes.find((c) => c.indicador === "FATURAMENTO");
                const sf = f ? SITUACAO[f.progresso.situacao] : null;
                return (
                  <tr key={v.id} className="border-b border-borda last:border-b-0 hover:bg-fundo/60">
                    <th scope="row" className="py-3.5 pr-3 pl-6 text-left font-semibold whitespace-nowrap">
                      <span className="flex items-center gap-3">
                        <span className="numeros w-4 text-xs font-bold text-texto-suave">{n + 1}</span>
                        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primaria-suave text-xs font-extrabold text-primaria-texto">{iniciais(v.nome)}</span>
                        <span>
                          <Link prefetch={false} className="relative z-10 underline decoration-borda-forte hover:decoration-texto" href={`/comercial/desempenho?mes=${p.mes}&v=${v.id}`}>{v.nome}</Link>
                          <span className="block text-xs font-normal text-texto-suave">{v.tipo === "EXTERNO" ? "Vendedor externo" : "Vendedor interno"}</span>
                        </span>
                      </span>
                    </th>
                    <td className="relative min-w-56 px-3 py-3.5 hover:bg-fundo">
                      {f && sf ? (
                        <>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="numeros font-extrabold"><Link prefetch={false} href={hrefDetalhe("VENDAS", p.mes, { pessoa: v.id })} aria-label={`Vendas de ${v.nome}: ver de onde vem`} className="after:absolute after:inset-0">{formatarValor(f.progresso.realizado, true)}</Link></span>
                            <Selo tom={faixaPct(f.progresso.pct).tom}>{Math.round((f.progresso.pct ?? 0) * 100)}%</Selo>
                          </div>
                          <div className="mt-1.5"><BarraMeta progresso={f.progresso} rotulo={`Vendas de ${v.nome}`} fina /></div>
                          <span className="numeros mt-1 block text-xs text-texto-suave">meta {f.progresso.meta ? formatarValor(f.progresso.meta, true) : "não definida"} · {sf.rotulo.toLowerCase()}</span>
                        </>
                      ) : "—"}
                    </td>
                    {colunas.map((i) => <Celula key={i} c={v.cartoes.find((x) => x.indicador === i)} nome={v.nome} href={DETALHE_EMPRESA[i] ? hrefDetalhe(DETALHE_EMPRESA[i]!, p.mes, { pessoa: v.id }) : undefined} />)}
                    <td className="numeros py-3.5 pr-6 pl-3 text-right text-base font-extrabold">{pct(v.taxaFechamento)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section aria-labelledby="visitas-meta" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
          <Titulo id="visitas-meta" detalhe="Vendedores externos">Visitas: meta × realizadas</Titulo>
          {externos.length === 0 ? <p className="text-texto-suave">Sem vendedores externos.</p> : (
            <>
              <ul className="flex h-56 items-end justify-around gap-3 border-b border-borda px-2">
                {externos.map((v) => {
                  const x = visitas(v);
                  return (
                    <li key={v.id} className="relative flex h-full w-full max-w-20 flex-col items-center justify-end gap-1.5 rounded-t-xl hover:bg-fundo">
                      <Link prefetch={false} href={hrefDetalhe("VISITAS", p.mes, { pessoa: v.id })} className="absolute inset-0" aria-label={`${v.nome}: ${x.realizado} visitas realizadas, meta ${x.meta || "não definida"}. Ver de onde vem`} />
                      <span className="numeros text-sm font-extrabold">{x.realizado}<span className="text-xs font-semibold text-texto-suave">/{x.meta || "—"}</span></span>
                      <div className="relative w-full rounded-t-xl border-2 border-dashed border-borda-forte" style={{ height: `${(Math.max(x.meta, x.realizado) / maiorVisitas) * 80}%` }}>
                        <div className={`absolute inset-x-0 bottom-0 rounded-t-lg ${faixaPct(x.pct).barra}`} style={{ height: `${Math.max(x.meta, x.realizado) ? (x.realizado / Math.max(x.meta, x.realizado)) * 100 : 0}%`, minHeight: x.realizado ? 6 : 0 }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <ul className="-mt-2 flex justify-around gap-3 px-2" aria-hidden="true">
                {externos.map((v) => <li key={v.id} className="w-full max-w-20 truncate text-center text-xs font-semibold">{v.nome.replace(/\s*\(exemplo\)/, "")}</li>)}
              </ul>
              <p className="flex gap-4 text-xs text-texto-suave">
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-3 rounded bg-secundaria" /> Realizadas (cor = % da meta)</span>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block size-3 rounded border-2 border-dashed border-borda-forte" /> Meta do mês</span>
              </p>
            </>
          )}
        </section>

        <section aria-labelledby="funil-mes" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
          <Titulo id="funil-mes" detalhe="Do lead à venda">Funil do mês</Titulo>
          <ol className="flex flex-col items-center gap-1">
            {p.funil.map((e) => (
              <li key={e.nome} className="flex w-full flex-col items-center gap-1">
                {e.conversao != null && <span className="numeros rounded-full bg-fundo px-2.5 py-0.5 text-[11px] font-bold text-texto-suave">↓ {pct(e.conversao)} avançam</span>}
                <Link prefetch={false} href={hrefFunil(e.nome, p.mes)} className="fundo-primaria-suave flex min-h-12 items-center hover:brightness-95 justify-between gap-3 rounded-xl border border-borda px-4 text-primaria-texto" style={{ width: `${Math.max(38, (e.quantidade / topo) * 100)}%` }}>
                  <span className="truncate text-sm font-semibold">{e.nome}</span>
                  <span className="numeros font-titulo text-lg font-extrabold">{e.quantidade}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section aria-labelledby="perdas" className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6">
        <Titulo id="perdas" detalhe="O que mais faz o negócio escapar">Perdas por motivo</Titulo>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {([["Leads perdidos", p.perdas.leads], ["Orçamentos recusados", p.perdas.orcamentos]] as const).map(([titulo, lista]) => (
            <div key={titulo}>
              <h3 className="mb-3 text-[12px] font-bold tracking-[0.08em] text-texto-suave uppercase">{titulo}</h3>
              {lista.length === 0 ? <p className="text-sm text-texto-suave">Nenhum no mês.</p> : (
                <ul className="flex flex-col gap-2.5 text-sm">
                  {lista.map((x) => (
                    <li key={x.motivo} className="relative -mx-2 rounded-xl px-2 py-1 hover:bg-fundo">
                      <div className="flex justify-between gap-2"><Link prefetch={false} href={titulo === "Leads perdidos" ? "/comercial/leads" : "/comercial/orcamentos?f=RECUSADO"} className="after:absolute after:inset-0">{x.motivo}</Link><span className="numeros font-bold">{x.quantidade}</span></div>
                      <div className="mt-1 h-1.5 rounded-full bg-fundo"><div className="h-full rounded-full bg-perigo" style={{ width: `${(x.quantidade / maiorPerda) * 100}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
