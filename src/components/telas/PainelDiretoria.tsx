import Link from "next/link";
import type { ReactNode } from "react";
import { Selo, type Tom } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import type { painelComercial } from "@/servicos/desempenho";
import type { painelAtendimento, painelEngenharia, painelTecnicos } from "@/servicos/desempenho-operacao";
import type { pessoasEFrota } from "@/servicos/diretoria";
import { Anel, faixaPct } from "./Metas";
import { iniciais } from "./PainelMetasComercial";
import { hrefDetalhe } from "@/lib/detalhe";

type Comercial = Awaited<ReturnType<typeof painelComercial>>;
type Tecnicos = Awaited<ReturnType<typeof painelTecnicos>>;
type Atendimento = Awaited<ReturnType<typeof painelAtendimento>>;
type Engenharia = Awaited<ReturnType<typeof painelEngenharia>>;
type Pessoas = Awaited<ReturnType<typeof pessoasEFrota>>;

const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const min = (x: number | null) => (x == null ? "—" : `${Math.round(x)} min`);

function Area({ id, titulo, href, rotuloLink, children }: { id: string; titulo: string; href: string; rotuloLink: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="relevo flex min-w-0 flex-col gap-4 rounded-3xl border border-borda bg-superficie p-5 @container">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={id} className="font-titulo text-base font-extrabold tracking-tight">{titulo}</h3>
        <Link prefetch={false} href={href} className="inline-flex min-h-11 items-center text-sm font-semibold underline">{rotuloLink}</Link>
      </header>
      {children}
    </section>
  );
}

/** Número do raio-x; com `href`, o cartão inteiro abre a tela de onde o número vem. */
function Numero({ rotulo, valor, detalhe, tom, href }: { rotulo: string; valor: string; detalhe?: string; tom?: Tom; href?: string }) {
  return (
    <div className={`relative min-w-0 rounded-2xl bg-fundo p-3 @container ${href ? "hover:bg-borda/40" : ""}`}>
      <dt className="flex items-center justify-between gap-1 text-[11px] font-semibold tracking-wide text-texto-suave uppercase">{href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-2xl">{rotulo}</Link> : rotulo}</dt>
      <dd className="numeros mt-0.5 flex flex-wrap items-center gap-2 text-xl font-extrabold @max-[10rem]:text-base">{valor}{tom && <Selo tom={tom}>{tom === "perigo" ? "Atenção" : tom === "destaque" ? "Acompanhar" : "OK"}</Selo>}</dd>
      {detalhe && <dd className="text-[11.5px] text-texto-suave">{detalhe}</dd>}
    </div>
  );
}

function Grade({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-1 gap-2.5 @[18rem]:grid-cols-2 @2xl:grid-cols-4">{children}</dl>;
}

/** Linha de ranking com avatar, barra e percentual na cor da faixa. */
function LinhaPessoa({ nome, pct: p, detalhe }: { nome: string; pct: number | null; detalhe: string }) {
  const f = faixaPct(p);
  return (
    <li className="flex items-center gap-3 py-2">
      <span aria-hidden="true" className="fundo-primaria-suave grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold text-primaria-texto">{iniciais(nome)}</span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"><span className="min-w-0 truncate font-semibold">{nome}</span><span className="numeros min-w-0 text-xs text-texto-suave">{detalhe}</span></p>
        <div className="mt-1 h-1.5 rounded-full bg-fundo"><div className={`h-full rounded-full ${f.barra}`} style={{ width: `${Math.min(100, (p ?? 0) * 100)}%` }} /></div>
      </div>
      <span className="numeros w-11 shrink-0 text-right text-sm font-bold">{pct(p)}</span>
    </li>
  );
}

export function RaioXComercial({ c, mes }: { c: Comercial; mes: string }) {
  const fat = c.empresa.find((x) => x.indicador === "FATURAMENTO")!.progresso;
  const vendas = c.funil[c.funil.length - 1].quantidade;
  const ranking = [...c.vendedores]
    .map((v) => ({ v, p: v.cartoes.find((x) => x.indicador === "FATURAMENTO")!.progresso }))
    .sort((a, b) => (b.p.pct ?? -1) - (a.p.pct ?? -1))
    .slice(0, 5);
  const maior = Math.max(1, ...c.funil.map((f) => f.quantidade));
  return (
    <Area id="rx-comercial" titulo="Comercial" href="/comercial/desempenho" rotuloLink="Ver equipe comercial">
      <Grade>
        <Numero href={hrefDetalhe("VENDAS", mes)} rotulo="Vendas × meta" valor={pct(fat.pct)} detalhe={`${formatarCentavos(fat.realizado)} de ${formatarCentavos(fat.meta)}`} />
        <Numero href={hrefDetalhe("VENDAS", mes)} rotulo="Ticket médio" valor={c.saude.ticketMedioCentavos == null ? "—" : formatarCentavos(c.saude.ticketMedioCentavos)} detalhe={`${vendas} venda(s) no mês`} />
        <Numero href={`/comercial/desempenho?mes=${mes}`} rotulo="Projeção" valor={formatarCentavos(fat.projecao)} detalhe="No ritmo atual" tom={fat.meta && fat.projecao < fat.meta ? "destaque" : undefined} />
        <Numero href="/comercial/funil" rotulo="Proposta → venda" valor={pct(c.funil[3].conversao)} detalhe="Conversão do mês" />
      </Grade>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <h4 className="text-[11px] font-bold tracking-wide text-texto-suave uppercase">Funil do mês</h4>
          <ol className="mt-2 flex flex-col gap-1.5">
            {c.funil.map((f) => (
              <li key={f.nome} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 text-sm">
                <span>{f.nome}</span>
                <span className="numeros font-bold">{f.quantidade}{f.conversao != null && <span className="ml-1 text-xs font-normal text-texto-suave">({pct(f.conversao)})</span>}</span>
                <div className="col-span-2 h-1.5 rounded-full bg-fundo"><div className="fundo-marca h-full rounded-full" style={{ width: `${(f.quantidade / maior) * 100}%` }} /></div>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h4 className="text-[11px] font-bold tracking-wide text-texto-suave uppercase">Vendedores: % da meta de vendas</h4>
          <ul className="mt-1 divide-y divide-borda">
            {ranking.map(({ v, p }) => <LinhaPessoa key={v.id} nome={v.nome} pct={p.pct} detalhe={formatarCentavos(p.realizado)} />)}
          </ul>
        </div>
      </div>
    </Area>
  );
}

export function RaioXOperacao({ t, a, mes }: { t: Tecnicos; a: Atendimento; mes: string }) {
  const ranking = [...t.tecnicos].sort((x, y) => (y.meta.pct ?? -1) - (x.meta.pct ?? -1)).slice(0, 5);
  const metaChegada = a.metas.chegadaNoPrazo;
  return (
    <Area id="rx-operacao" titulo="Operação de campo e plantão" href="/ordens-de-servico/desempenho" rotuloLink="Ver equipe técnica">
      <Grade>
        <Numero href={hrefDetalhe("OS_CONCLUIDAS", mes)} rotulo="OS concluídas" valor={pct(t.equipe.pct)} detalhe={`${t.equipe.realizado} de ${t.equipe.meta} na meta da equipe`} />
        <Numero href={hrefDetalhe("RETRABALHO", mes)} rotulo="Sem retorno em garantia" valor={pct(t.primeiraVisita)} detalhe={`${t.retornos} retorno(s) em garantia`} tom={t.primeiraVisita != null && t.primeiraVisita < t.metaPrimeiraVisita ? "destaque" : undefined} />
        <Numero href={hrefDetalhe("CHEGADA", mes)} rotulo="Plantão no prazo" valor={pct(a.total.chegadaNoPrazo)} detalhe={`Meta ${pct(metaChegada)} · ${a.total.abertos} chamado(s)`} tom={a.total.chegadaNoPrazo != null && a.total.chegadaNoPrazo < metaChegada ? "perigo" : "primaria"} />
        <Numero href={`/atendimento/desempenho?mes=${mes}`} rotulo="Despacho (mediana)" valor={min(a.total.despachoMedianoMin)} detalhe={`Meta ${a.metas.despachoMin} min · ${a.total.emAberto} em aberto agora`} tom={a.total.despachoMedianoMin != null && a.total.despachoMedianoMin > a.metas.despachoMin ? "destaque" : undefined} />
      </Grade>
      <div>
        <h4 className="text-[11px] font-bold tracking-wide text-texto-suave uppercase">Técnicos: % da meta de OS</h4>
        <ul className="mt-1 divide-y divide-borda">
          {ranking.map((x) => <LinhaPessoa key={x.id} nome={x.nome} pct={x.meta.pct} detalhe={`${x.concluidas} OS · 1ª visita ${pct(x.primeiraVisita)} · pontual ${pct(x.pontualidade)}`} />)}
        </ul>
      </div>
    </Area>
  );
}

export function RaioXEngenharia({ e, mes }: { e: Engenharia; mes: string }) {
  const urgentes = e.carteira.vencidos.quantidade + e.carteira.ate30.quantidade + e.carteira.ate60.quantidade;
  const valor = e.carteira.vencidos.valorCentavos + e.carteira.ate30.valorCentavos + e.carteira.ate60.valorCentavos + e.carteira.ate90.valorCentavos;
  return (
    <Area id="rx-engenharia" titulo="Engenharia, laudos e obras" href="/laudos/desempenho" rotuloLink="Ver engenharia">
      <div className="flex items-center gap-4">
        <Anel pct={e.laudos.pct ?? 0} tamanho={72} />
        <p className="text-sm"><Link prefetch={false} href={hrefDetalhe("LAUDOS", mes)} className="float-right inline-flex min-h-11 items-center text-xs font-semibold text-primaria-texto underline">Ver laudos do mês →</Link><b className="numeros text-lg">{e.laudos.realizado}</b> de <b className="numeros">{e.laudos.meta}</b> laudos da meta do mês<br /><span className="text-xs text-texto-suave">Projeção {e.laudos.projecao} · {e.engenheiros.reduce((s, x) => s + x.rascunhos, 0)} rascunho(s) parados</span></p>
      </div>
      <Grade>
        <Numero href="/laudos/vencimentos" rotulo="Laudos a renovar" valor={String(urgentes)} detalhe="Vencidos ou vencendo em 60 dias" tom={urgentes ? "destaque" : "primaria"} />
        <Numero href="/laudos/vencimentos" rotulo="Renovações possíveis" valor={formatarCentavos(valor)} detalhe="Valor dos laudos que vencem em até 90 dias" />
        <Numero href="/orgaos" rotulo="Processos em órgãos" valor={String(e.processos.emAndamento)} detalhe={`${e.processos.emExigencia} em exigência · ${e.processos.prazoVencido} com prazo vencido`} tom={e.processos.prazoVencido ? "perigo" : undefined} />
        <Numero href="/projetos" rotulo="Obras" valor={String(e.obras.ativas)} detalhe={`${e.obras.atrasadas} atrasada(s) · aprovação de 1ª ${pct(e.processos.aprovacaoDePrimeira)}`} tom={e.obras.atrasadas ? "perigo" : "primaria"} />
      </Grade>
    </Area>
  );
}

export function RaioXPessoas({ p }: { p: Pessoas }) {
  return (
    <Area id="rx-pessoas" titulo="Pessoas, segurança e frota" href="/pessoas" rotuloLink="Ver pessoas">
      <Grade>
        <Numero href="/pessoas" rotulo="NR10 em dia" valor={`${p.nr10EmDia}/${p.tecnicos}`} detalhe="Técnicos aptos a operar" tom={p.nr10EmDia < p.tecnicos ? "perigo" : "primaria"} />
        <Numero href="/pessoas" rotulo="Treinamentos" valor={String(p.treinamentosVencidos)} detalhe={`vencido(s) · ${p.treinamentosVencendo} vencendo em ${p.diasAviso} dias`} tom={p.treinamentosVencidos ? "perigo" : p.treinamentosVencendo ? "destaque" : "primaria"} />
        <Numero href="/pessoas" rotulo="Correções de ponto" valor={String(p.correcoesPonto)} detalhe="Aguardando aprovação" tom={p.correcoesPonto ? "destaque" : undefined} />
        <Numero href="/configuracoes/usuarios" rotulo="Equipe ativa" valor={String(p.equipe)} detalhe={`${p.tecnicos} técnico(s) em campo`} />
        <Numero href="/frota" rotulo="Veículos parados" valor={`${p.veiculosParados}/${p.veiculos}`} detalhe="Bloqueados ou em manutenção" tom={p.veiculosParados ? "perigo" : "primaria"} />
        <Numero href="/frota" rotulo="Documentos da frota" valor={String(p.documentosVencendo)} detalhe={`Licenciamento ou seguro em ${p.diasAviso} dias`} tom={p.documentosVencendo ? "destaque" : undefined} />
        <Numero href="/frota" rotulo="Revisão por km" valor={String(p.revisaoPorKm)} detalhe="Veículos perto da revisão" tom={p.revisaoPorKm ? "destaque" : undefined} />
        <Numero href="/ferramentas" rotulo="Ferramentas" valor={String(p.ferramentasIndisponiveis)} detalhe={`indisponível(is) · ${p.calibracaoVencendo} calibração vencendo`} tom={p.ferramentasIndisponiveis || p.calibracaoVencendo ? "destaque" : undefined} />
      </Grade>
    </Area>
  );
}

/** Pendências que pedem decisão da diretoria hoje. */
export function DecidaHoje({ itens }: { itens: { destaque: string; texto: string; href: string }[] }) {
  if (!itens.length) return null;
  return (
    <section aria-labelledby="decida" className="relevo flex flex-col gap-3 rounded-3xl border border-borda bg-superficie p-5">
      <h2 id="decida" className="font-titulo text-lg font-extrabold tracking-tight">Decida hoje</h2>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {itens.map((i) => (
          <li key={i.href + i.destaque}>
            <Link prefetch={false} href={i.href} className="flex min-h-11 items-center gap-3 rounded-2xl bg-fundo px-4 py-3 text-sm hover:bg-borda/40">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-destaque" />
              <span><b>{i.destaque}</b> {i.texto}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
