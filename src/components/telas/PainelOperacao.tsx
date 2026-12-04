import Link from "next/link";
import { hrefDetalhe } from "@/lib/detalhe";
import type { ReactNode } from "react";
import { Selo } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { salvarMetaOperacao } from "@/app/acoes/metas-operacao";
import { formatarCentavos } from "@/lib/dinheiro";
import type { DiasUteis, Progresso } from "@/lib/metas-calculo";
import type { DesempenhoAtendente, DesempenhoEngenheiro, DesempenhoTecnico } from "@/servicos/desempenho-operacao";
import { Anel, BarraMeta, faixaPct, CartaoMetaVisual, CartaoNumero, DestaqueMeta, SITUACAO, type Acabamento } from "./Metas";
import { RitmoDoMes, Titulo, iniciais } from "./PainelMetasComercial";

export const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const minutos = (m: number | null) => (m == null ? "—" : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`);
const diasTxt = (d: number | null) => (d == null ? "—" : `${d.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} ${d === 1 ? "dia" : "dias"}`);

export function nomeMes(m: string) {
  const t = new Date(`${m}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function FiltroMes({ acao, mes, manter = {} }: { acao: string; mes: string; manter?: Record<string, string | undefined> }) {
  return (
    <form className="flex items-end gap-2" action={acao}>
      {Object.entries(manter).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div>
        <label htmlFor="mes" className="text-sm font-semibold">Mês</label>
        <input id="mes" name="mes" type="month" defaultValue={mes} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" />
      </div>
      <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver</button>
    </form>
  );
}

/** Caixa de seção do painel no computador. */
function Bloco({ id, titulo, detalhe, children, className = "" }: { id: string; titulo: string; detalhe?: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-6 ${className}`}>
      <Titulo id={id} detalhe={detalhe}>{titulo}</Titulo>
      {children}
    </section>
  );
}

/** Indicador contra uma meta percentual (ex.: chegada no prazo ≥ 90%). */
function CartaoAlvo({ titulo, valor, alvo, detalhe, menorMelhor = false, texto, href }: { titulo: string; valor: number | null; alvo: number; detalhe: string; menorMelhor?: boolean; texto?: string; href?: string }) {
  const ok = valor == null ? null : menorMelhor ? valor <= alvo : valor >= alvo;
  return (
    <article className="relevo relative flex min-w-0 items-center justify-between gap-3 rounded-3xl border border-borda bg-superficie p-5 hover:border-borda-forte">
      <div className="flex min-w-0 flex-col gap-1">
        <header className="flex flex-wrap items-center gap-2">
          <h3 className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{href ? <Link prefetch={false} href={href} className="after:absolute after:inset-0 after:rounded-3xl">{titulo} <span aria-hidden="true" className="text-primaria-texto">→</span></Link> : titulo}</h3>
          {ok != null && <Selo tom={ok ? "primaria" : "perigo"}>{ok ? "Dentro da meta" : "Fora da meta"}</Selo>}
        </header>
        <p className="numeros font-titulo text-[30px] leading-tight font-extrabold tracking-tight">{texto ?? pct(valor)}</p>
        <p className="text-xs text-texto-suave">{detalhe}</p>
      </div>
      {!menorMelhor && valor != null && <Anel pct={valor} tamanho={68} />}
    </article>
  );
}

function FormMeta({ usuarioId, mes, atual, rotulo }: { usuarioId: string; mes: string; atual: number; rotulo: string }) {
  return (
    <Formulario acao={salvarMetaOperacao} rotulo={rotulo} className="flex items-center gap-2">
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <input type="hidden" name="mes" value={mes} />
      <label className="sr-only" htmlFor={`meta-${usuarioId}`}>{rotulo}</label>
      <input id={`meta-${usuarioId}`} name="valor" inputMode="numeric" defaultValue={atual || ""} placeholder="Meta" className="numeros min-h-11 w-20 rounded-xl border border-borda-forte bg-superficie px-3 text-sm" />
      <BotaoEnviar variante="contorno" className="text-sm">Salvar</BotaoEnviar>
    </Formulario>
  );
}

function Pessoa({ nome, sub }: { nome: string; sub: string }) {
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primaria-suave text-xs font-extrabold text-primaria-texto">{iniciais(nome)}</span>
      <span className="whitespace-nowrap">{nome}<span className="block text-xs font-normal text-texto-suave">{sub}</span></span>
    </span>
  );
}

function CelulaMeta({ p, rotulo }: { p: Progresso; rotulo: string }) {
  const s = SITUACAO[p.situacao];
  return (
    <div className="min-w-44">
      <div className="flex items-baseline justify-between gap-2">
        <span className="numeros font-extrabold">{p.realizado}<span className="text-xs font-semibold text-texto-suave"> / {p.meta || "—"}</span></span>
        {p.meta > 0 && <Selo tom={faixaPct(p.pct).tom}>{pct(p.pct)}</Selo>}
      </div>
      <div className="mt-1.5"><BarraMeta progresso={p} rotulo={rotulo} fina /></div>
      <span className="mt-1 block text-xs text-texto-suave">{s.rotulo}</span>
    </div>
  );
}

/** Célula de tabela inteira clicável, levando ao detalhe do número. */
function CelulaLink({ href, rotulo, forte = false, children }: { href: string; rotulo: string; forte?: boolean; children: ReactNode }) {
  return (
    <td className={`relative px-3 py-3.5 hover:bg-fundo ${forte ? "font-bold" : ""}`}>
      <Link prefetch={false} href={href} aria-label={`${rotulo}: ver de onde vem`} className="absolute inset-0" />
      {children}
    </td>
  );
}

const TH = "px-3 py-2.5 text-left text-[11px] font-bold tracking-[0.08em] text-texto-suave uppercase";

// ---------------------------------------------------------------- Técnico

/** Metas do técnico no celular (vidro) ou no computador. */
export function PainelTecnico({ d, acabamento = "padrao", base }: { d: DesempenhoTecnico & { janelaDias: number; toleranciaAtrasoMin: number; mes: string }; acabamento?: Acabamento; base?: string }) {
  const ver = (chave: string) => hrefDetalhe(chave, d.mes, { pessoa: d.id }, base);
  return (
    <>
      <CartaoMetaVisual href={ver("OS_CONCLUIDAS")} titulo="OS concluídas" progresso={d.meta} dinheiro={false} acabamento={acabamento} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CartaoNumero href={ver("RETRABALHO")} titulo="Resolvidas na 1ª visita" valor={pct(d.primeiraVisita)} detalhe={`${d.retornos} retorno(s) de garantia em até ${d.janelaDias} dias`} pct={d.primeiraVisita} acabamento={acabamento} />
        <CartaoNumero href={ver("OS_CONCLUIDAS")} titulo="Pontualidade" valor={pct(d.pontualidade)} detalhe={`OS agendadas iniciadas com até ${d.toleranciaAtrasoMin} min de atraso`} pct={d.pontualidade} acabamento={acabamento} />
        <CartaoNumero href={ver("CHEGADA")} titulo="Chegada no prazo" valor={pct(d.chegadaNoPrazo)} detalhe={`${d.chamados} chamado(s) do plantão no mês`} pct={d.chegadaNoPrazo} acabamento={acabamento} />
        <CartaoNumero href={ver("CHEGADA")} titulo="Tempo de chegada" valor={minutos(d.chegadaMedianaMin)} detalhe="Mediana entre abrir o chamado e chegar" acabamento={acabamento} />
      </div>
      <p className="px-1 text-xs text-texto-suave">Retornos de garantia não contam para a meta.</p>
    </>
  );
}

/** Resumo compacto para a tela Hoje do técnico. */
export function ResumoMetaTecnico({ p }: { p: Progresso }) {
  const s = SITUACAO[p.situacao];
  return (
    <Link prefetch={false} href="/tecnico/desempenho" className="vidro vidro-claro flex min-h-11 items-center gap-3 rounded-3xl p-4 hover:brightness-105">
      {p.meta > 0 ? <Anel pct={p.pct ?? 0} tamanho={52} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-bold tracking-wide text-texto-suave uppercase">Minha meta do mês</span>
        <span className="numeros block text-[17px] font-extrabold">{p.realizado} de {p.meta || "—"} OS concluídas</span>
        <span className="block text-xs text-texto-suave">{p.meta ? s.rotulo : "Meta ainda não definida"} · ver detalhes</span>
      </span>
      <span aria-hidden="true" className="text-xl text-texto-suave">›</span>
    </Link>
  );
}

type PainelTec = {
  mes: string; dias: DiasUteis; janelaDias: number; toleranciaAtrasoMin: number; equipe: Progresso;
  primeiraVisita: number | null; chegadaNoPrazo: number | null; retornos: number; tecnicos: DesempenhoTecnico[];
};

export function PainelEquipeTecnica({ p, podeDefinir }: { p: PainelTec; podeDefinir: boolean }) {
  const equipe = [...p.tecnicos].sort((a, b) => (b.meta.pct ?? 0) - (a.meta.pct ?? 0));
  return (
    <>
      <RitmoDoMes dias={p.dias} />
      <DestaqueMeta titulo="OS concluídas pela equipe" progresso={p.equipe} dinheiro={false} legenda="de meta da equipe no mês" href={hrefDetalhe("OS_CONCLUIDAS", p.mes)} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <CartaoNumero href={hrefDetalhe("RETRABALHO", p.mes)} titulo="Resolvidas na 1ª visita" valor={pct(p.primeiraVisita)} detalhe={`${p.retornos} retorno(s) de garantia em até ${p.janelaDias} dias`} pct={p.primeiraVisita} />
        <CartaoNumero href={hrefDetalhe("CHEGADA", p.mes)} titulo="Chegada no prazo" valor={pct(p.chegadaNoPrazo)} detalhe="Chamados do plantão atendidos dentro da promessa" pct={p.chegadaNoPrazo} />
        <CartaoNumero href="/pessoas" titulo="Técnicos ativos" valor={String(p.tecnicos.length)} detalhe="Com perfil técnico e acesso liberado" />
      </div>
      <section aria-labelledby="equipe-tecnica" className="relevo overflow-hidden rounded-3xl border border-borda bg-superficie">
        <div className="px-6 pt-5 pb-3"><Titulo id="equipe-tecnica" detalhe="Ordenado pelo percentual da meta">Equipe técnica</Titulo></div>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Equipe técnica">
          <table className="w-full min-w-[940px] text-sm">
            <thead className="border-y border-borda bg-fundo/70">
              <tr>
                <th className={`${TH} pl-6`}>Técnico</th><th className={TH}>OS concluídas</th><th className={TH}>1ª visita</th>
                <th className={TH}>Pontualidade</th><th className={TH}>Chegada no prazo</th><th className={TH}>Tempo de chegada</th>
                {podeDefinir && <th className={`${TH} pr-6`}>Meta do mês</th>}
              </tr>
            </thead>
            <tbody className="numeros">
              {equipe.map((t) => (
                <tr key={t.id} className="border-b border-borda last:border-b-0 hover:bg-fundo/60">
                  <th scope="row" className="py-3.5 pr-3 pl-6 text-left font-semibold"><Link prefetch={false} href={`/pessoas/${t.id}`} className="underline decoration-borda-forte hover:decoration-texto"><Pessoa nome={t.nome} sub={`${t.retornos} retorno(s)`} /></Link></th>
                  <CelulaLink href={hrefDetalhe("OS_CONCLUIDAS", p.mes, { pessoa: t.id })} rotulo={`OS concluídas de ${t.nome}`}><CelulaMeta p={t.meta} rotulo={`OS concluídas de ${t.nome}`} /></CelulaLink>
                  <CelulaLink href={hrefDetalhe("RETRABALHO", p.mes, { pessoa: t.id })} rotulo={`Retornos de ${t.nome}`} forte>{pct(t.primeiraVisita)}</CelulaLink>
                  <CelulaLink href={hrefDetalhe("OS_CONCLUIDAS", p.mes, { pessoa: t.id })} rotulo={`OS de ${t.nome}`} forte>{pct(t.pontualidade)}</CelulaLink>
                  <CelulaLink href={hrefDetalhe("CHEGADA", p.mes, { pessoa: t.id })} rotulo={`Chamados de ${t.nome}`} forte>{pct(t.chegadaNoPrazo)}<span className="block text-xs font-normal text-texto-suave">{t.chamados} chamado(s)</span></CelulaLink>
                  <CelulaLink href={hrefDetalhe("CHEGADA", p.mes, { pessoa: t.id })} rotulo={`Chegadas de ${t.nome}`} forte>{minutos(t.chegadaMedianaMin)}</CelulaLink>
                  {podeDefinir && <td className="py-3.5 pr-6 pl-3"><FormMeta usuarioId={t.id} mes={p.mes} atual={t.meta.meta} rotulo={`Meta de OS de ${t.nome}`} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-sm text-texto-suave">Retornos de garantia não contam para a meta. A janela de retrabalho e a tolerância de atraso ({p.toleranciaAtrasoMin} min) ficam em Configurações.</p>
    </>
  );
}

// ---------------------------------------------------------------- Engenharia

type Faixa = { quantidade: number; valorCentavos: number; comProposta: number };
type PainelEng = {
  mes: string; dias: DiasUteis; laudos: Progresso; engenheiros: DesempenhoEngenheiro[];
  carteira: { vencidos: Faixa; ate30: Faixa; ate60: Faixa; ate90: Faixa };
  processos: { emAndamento: number; aguardandoOrgao: number; emExigencia: number; prazoVencido: number; aprovacaoDePrimeira: number | null; encerrados: number };
  obras: { ativas: number; atrasadas: number };
};

export function PainelEngenharia({ p, podeDefinir }: { p: PainelEng; podeDefinir: boolean }) {
  const faixas = [["Vencidos", p.carteira.vencidos, "bg-perigo"], ["Até 30 dias", p.carteira.ate30, "bg-destaque"], ["31 a 60 dias", p.carteira.ate60, "bg-secundaria"], ["61 a 90 dias", p.carteira.ate90, "bg-primaria"]] as const;
  const maior = Math.max(1, ...faixas.map(([, f]) => f.valorCentavos));
  const total = faixas.reduce((s, [, f]) => s + f.valorCentavos, 0);
  return (
    <>
      <RitmoDoMes dias={p.dias} />
      <DestaqueMeta titulo="Laudos emitidos" progresso={p.laudos} dinheiro={false} legenda="de meta da engenharia no mês" href={hrefDetalhe("LAUDOS", p.mes)} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-4">
        {p.engenheiros.map((e) => (
          <article key={e.id} className="relevo flex flex-col gap-4 rounded-3xl border border-borda bg-superficie p-5">
            <header className="flex items-center justify-between gap-2"><Pessoa nome={e.nome} sub="Responsável técnico" />{e.meta.meta > 0 && <Selo tom={SITUACAO[e.meta.situacao].tom}>{SITUACAO[e.meta.situacao].rotulo}</Selo>}</header>
            <Link prefetch={false} href={hrefDetalhe("LAUDOS", p.mes, { pessoa: e.id })} className="-m-2 rounded-2xl p-2 hover:bg-fundo" aria-label={`Laudos de ${e.nome}: ver de onde vem`}><CelulaMeta p={e.meta} rotulo={`Laudos de ${e.nome}`} /></Link>
            <dl className="numeros grid grid-cols-3 divide-x divide-borda border-t border-borda pt-3 text-center">
              <div><dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">Com ART</dt><dd className="font-bold">{pct(e.comArt)}</dd></div>
              <div><dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase">Emissão</dt><dd className="font-bold">{diasTxt(e.prazoEmissaoDias)}</dd></div>
              <div><dt className="text-[10.5px] font-semibold tracking-wide text-texto-suave uppercase"><Link prefetch={false} href="/laudos" className="underline">Rascunhos</Link></dt><dd className="font-bold">{e.rascunhos}</dd></div>
            </dl>
            {e.rascunhoMaisAntigoDias != null && e.rascunhoMaisAntigoDias > 7 && <p className="text-xs text-perigo">Rascunho parado há {e.rascunhoMaisAntigoDias} dias.</p>}
            {podeDefinir && <FormMeta usuarioId={e.id} mes={p.mes} atual={e.meta.meta} rotulo={`Meta de laudos de ${e.nome}`} />}
          </article>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Bloco id="carteira" titulo="Carteira de vencimentos" detalhe={`${formatarCentavos(total)} em renovações`}>
          <ul className="flex flex-col gap-3">
            {faixas.map(([rotulo, f, cor]) => (
              <li key={rotulo} className="relative -mx-2 rounded-xl px-2 py-1 hover:bg-fundo">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <Link prefetch={false} href="/laudos/vencimentos" className="font-semibold after:absolute after:inset-0">{rotulo}</Link>
                  <span className="numeros text-texto-suave"><b className="text-texto">{f.quantidade}</b> laudo(s) · {formatarCentavos(f.valorCentavos)} · {f.comProposta} com proposta</span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-fundo"><div className={`h-full rounded-full ${cor}`} style={{ width: `${(f.valorCentavos / maior) * 100}%`, minWidth: f.quantidade ? 8 : 0 }} /></div>
              </li>
            ))}
          </ul>
          <Link prefetch={false} href="/laudos/vencimentos" className="text-sm font-semibold underline">Abrir carteira e gerar propostas</Link>
        </Bloco>
        <Bloco id="processos" titulo="Concessionária e órgãos" detalhe={`${p.processos.emAndamento} processo(s) em andamento`}>
          <dl className="numeros grid grid-cols-2 gap-3">
            {([["Aguardando o órgão", p.processos.aguardandoOrgao, "neutro"], ["Em exigência (conosco)", p.processos.emExigencia, p.processos.emExigencia ? "destaque" : "neutro"], ["Prazo de resposta vencido", p.processos.prazoVencido, p.processos.prazoVencido ? "perigo" : "neutro"], ["Obras atrasadas", p.obras.atrasadas, p.obras.atrasadas ? "perigo" : "neutro"]] as const).map(([r, v, tom]) => (
              <div key={r} className="relative rounded-2xl bg-fundo p-4 hover:bg-borda/40">
                <dt className="text-xs text-texto-suave"><Link prefetch={false} href={r === "Obras atrasadas" ? "/projetos" : "/orgaos"} className="after:absolute after:inset-0 after:rounded-2xl">{r}</Link></dt>
                <dd className="mt-1 flex items-center gap-2 font-titulo text-2xl font-extrabold">{v}{tom !== "neutro" && <Selo tom={tom}>atenção</Selo>}</dd>
              </div>
            ))}
          </dl>
          <div className="flex items-center gap-4 rounded-2xl border border-borda p-4">
            {p.processos.aprovacaoDePrimeira != null && <Anel pct={p.processos.aprovacaoDePrimeira} tamanho={60} />}
            <p className="text-sm"><b>Aprovação de primeira</b><span className="block text-texto-suave">{p.processos.encerrados ? `${pct(p.processos.aprovacaoDePrimeira)} dos ${p.processos.encerrados} processos encerrados nos últimos 6 meses, sem exigência.` : "Nenhum processo encerrado nos últimos 6 meses."}</span></p>
          </div>
        </Bloco>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Atendimento

type PainelAtd = {
  mes: string; dias: DiasUteis;
  metas: { chegadaNoPrazo: number; despachoMin: number; promessaMin: number };
  total: { abertos: number; despachoMedianoMin: number | null; despachoNaMeta: number | null; chegadaNoPrazo: number | null; cancelados: number; emAberto: number };
  porUrgencia: { urgencia: string; quantidade: number }[];
  atendentes: DesempenhoAtendente[];
};
const URGENCIA: Record<string, [string, string]> = { EMERGENCIA: ["Emergência", "bg-perigo"], URGENTE: ["Urgente", "bg-destaque"], AGENDAR: ["Agendar", "bg-secundaria"], CEMIG: ["Concessionária", "bg-primaria"] };

export function PainelAtendimento({ p }: { p: PainelAtd }) {
  const maior = Math.max(1, ...p.porUrgencia.map((u) => u.quantidade));
  const t = p.total;
  return (
    <>
      <RitmoDoMes dias={p.dias} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        <CartaoAlvo href={hrefDetalhe("CHEGADA", p.mes)} titulo="Chegada do técnico no prazo" valor={t.chegadaNoPrazo} alvo={p.metas.chegadaNoPrazo} detalhe={`Meta: ${pct(p.metas.chegadaNoPrazo)} dentro da promessa de ${p.metas.promessaMin} min · inclui os que venceram sem chegada`} />
        <CartaoAlvo href={hrefDetalhe("CHAMADOS", p.mes)} titulo="Despacho na meta" valor={t.despachoNaMeta} alvo={p.metas.chegadaNoPrazo} detalhe={`Enviados ao técnico em até ${p.metas.despachoMin} min · alvo de ${pct(p.metas.chegadaNoPrazo)} dos chamados`} />
        <CartaoAlvo href={hrefDetalhe("CHAMADOS", p.mes)} titulo="Tempo até o despacho" valor={t.despachoMedianoMin} alvo={p.metas.despachoMin} menorMelhor texto={minutos(t.despachoMedianoMin)} detalhe={`Mediana do mês · meta ${p.metas.despachoMin} min`} />
        <CartaoNumero href={hrefDetalhe("CHAMADOS", p.mes)} titulo="Chamados no mês" valor={String(t.abertos)} detalhe={`${t.emAberto} em andamento agora · ${t.cancelados} cancelado(s)`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="atendentes" className="relevo overflow-hidden rounded-3xl border border-borda bg-superficie">
          <div className="px-6 pt-5 pb-3"><Titulo id="atendentes" detalhe="Chamados abertos por quem atendeu">Atendentes</Titulo></div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Atendentes">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-y border-borda bg-fundo/70"><tr><th className={`${TH} pl-6`}>Atendente</th><th className={TH}>Chamados</th><th className={TH}>Despacho</th><th className={TH}>Na meta</th><th className={`${TH} pr-6`}>Chegada no prazo</th></tr></thead>
              <tbody className="numeros">
                {p.atendentes.map((a) => (
                  <tr key={a.id} className="border-b border-borda last:border-b-0 hover:bg-fundo/60">
                    <th scope="row" className="py-3.5 pr-3 pl-6 text-left font-semibold"><Pessoa nome={a.nome} sub={`${a.cancelados} cancelado(s)`} /></th>
                    <CelulaLink href={hrefDetalhe("CHAMADOS", p.mes, { pessoa: a.id })} rotulo={`Chamados de ${a.nome}`}><span className="font-extrabold">{a.abertos}</span></CelulaLink>
                    <CelulaLink href={hrefDetalhe("CHAMADOS", p.mes, { pessoa: a.id })} rotulo={`Despachos de ${a.nome}`} forte>{minutos(a.despachoMedianoMin)}</CelulaLink>
                    <td className="px-3 py-3.5">{a.despachoNaMeta == null ? "—" : <Selo tom={a.despachoNaMeta >= p.metas.chegadaNoPrazo ? "primaria" : "perigo"}>{pct(a.despachoNaMeta)}</Selo>}</td>
                    <td className="py-3.5 pr-6 pl-3">{a.chegadaNoPrazo == null ? "—" : <Selo tom={a.chegadaNoPrazo >= p.metas.chegadaNoPrazo ? "primaria" : "perigo"}>{pct(a.chegadaNoPrazo)}</Selo>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <Bloco id="urgencias" titulo="Por urgência" detalhe="Chamados abertos no mês">
          <ul className="flex flex-col gap-3">
            {p.porUrgencia.map((u) => (
              <li key={u.urgencia} className="relative -mx-2 rounded-xl px-2 py-1 hover:bg-fundo">
                <div className="flex justify-between gap-2 text-sm"><Link prefetch={false} href={hrefDetalhe("CHAMADOS", p.mes, { grupo: URGENCIA[u.urgencia][0] })} className="font-semibold after:absolute after:inset-0">{URGENCIA[u.urgencia][0]}</Link><span className="numeros font-bold">{u.quantidade}</span></div>
                <div className="mt-1.5 h-2.5 rounded-full bg-fundo"><div className={`h-full rounded-full ${URGENCIA[u.urgencia][1]}`} style={{ width: `${(u.quantidade / maior) * 100}%`, minWidth: u.quantidade ? 8 : 0 }} /></div>
              </li>
            ))}
          </ul>
        </Bloco>
      </div>
      <p className="text-sm text-texto-suave">Metas de chegada, despacho e promessa do plantão são definidas pela diretoria em Configurações.</p>
    </>
  );
}
