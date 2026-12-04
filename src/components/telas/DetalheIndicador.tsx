import Link from "next/link";
import { Selo } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import type { Perfil } from "@/lib/perfis";
import { podeAcessarModulo } from "@/lib/permissoes";
import { GRUPO_RECEITA, type detalheIndicador, type FiltroDetalhe, type LinhaFonte } from "@/servicos/placar";
import { formatarUnidade } from "./PlacarMetas";
import { hrefDetalhe } from "@/lib/detalhe";

type Detalhe = Awaited<ReturnType<typeof detalheIndicador>>;

/** Até quantos registros a lista mostra (subtotais e total sempre consideram todos). */
export const LIMITE_LINHAS = 400;

const dataCurta = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

/** Linhas com valor em reais (soma); as demais contam registros. */
const emReais = (d: Detalhe) => d.unidade === "REAIS" || d.chave === "MARGEM";
const valorLinha = (v: number) => formatarCentavos(v);

/** Conta que leva da lista ao número do cartão, em português. */
function Conta({ d }: { d: Detalhe }) {
  const n = d.linhas.length;
  const soma = (f: (l: LinhaFonte) => boolean) => d.linhas.filter(f).reduce((s, l) => s + l.valor, 0);
  if (d.chave === "MARGEM") {
    const rec = soma((l) => l.grupo === GRUPO_RECEITA);
    const cus = soma((l) => l.grupo !== GRUPO_RECEITA);
    return <>Receita {formatarCentavos(rec)} − custos {formatarCentavos(cus)} = {formatarCentavos(rec - cus)}, dividido pela receita.</>;
  }
  if (d.chave === "CHEGADA") return <>{d.linhas.filter((l) => l.grupo === "No prazo").length} chamado(s) atendidos no prazo de {n} no mês.</>;
  if (d.chave === "RETRABALHO") return <>{d.linhas.filter((l) => l.grupo === "Voltou em garantia").length} de {n} OS concluídas voltaram em garantia.</>;
  if (d.unidade === "QTD") return <>{n} registro(s) no mês.</>;
  return <>Soma de {n} registro(s) de {d.clientes.filter((c) => c.nome !== "Sem cliente").length} cliente(s).</>;
}

/** Onde o detalhe está (período e filtros) para montar os links de filtro. */
export type Navegacao = { quando: string; filtro: FiltroDetalhe; base: string };

function Subtotais({ id, titulo, itens, d, total, link }: { id: string; titulo: string; itens: Detalhe["grupos"]; d: Detalhe; total: number; link?: (nome: string) => string }) {
  const mostra = itens.slice(0, 12);
  return (
    <section aria-labelledby={id} className="relevo flex min-w-0 flex-col gap-3 rounded-3xl border border-borda bg-superficie p-5">
      <h2 id={id} className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">{titulo}</h2>
      {itens.length === 0 ? <p className="text-sm text-texto-suave">Nada no mês.</p> : (
        <ul className="flex flex-col gap-2.5">
          {mostra.map((g) => (
            <li key={g.nome} className="relative -mx-2 flex flex-col gap-1 rounded-xl px-2 py-1 hover:bg-fundo">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold">{link && itens.length > 1 ? <Link prefetch={false} href={link(g.nome)} className="after:absolute after:inset-0 after:rounded-xl">{g.nome}</Link> : g.nome}</span>
                <span className="numeros shrink-0 font-bold">{emReais(d) ? formatarCentavos(g.valor) : g.registros}<span className="ml-1 text-xs font-normal text-texto-suave">{emReais(d) ? `· ${g.registros} reg.` : "reg."}</span></span>
              </div>
              <div aria-hidden="true" className="h-1.5 rounded-full bg-fundo">
                <div className="h-full rounded-full bg-primaria" style={{ width: `${total ? Math.max(2, (Math.abs(emReais(d) ? g.valor : g.registros) / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {itens.length > mostra.length && <p className="text-xs text-texto-suave">E mais {itens.length - mostra.length}; todos estão na lista abaixo.</p>}
    </section>
  );
}

export function DetalheIndicador({ d, perfis, nav }: { d: Detalhe; perfis: readonly Perfil[]; nav: Navegacao }) {
  const com = (extra: FiltroDetalhe) => hrefDetalhe(d.chave, nav.quando, { ...nav.filtro, ...extra }, nav.base);
  const sem = (campo: string) => hrefDetalhe(d.chave, nav.quando, { ...nav.filtro, [campo]: undefined }, nav.base);
  const palavraMeta = d.sentido === "MENOR" ? "Teto" : "Meta";
  const linhas = d.linhas.slice(0, LIMITE_LINHAS);
  const totalBarra = (xs: Detalhe["grupos"]) => Math.max(1, ...xs.map((g) => Math.abs(emReais(d) ? g.valor : g.registros)));
  // Só vira link o registro cuja tela o perfil pode abrir.
  const podeAbrir = (href: string | null) => Boolean(href && !d.proprio && podeAcessarModulo(perfis, href.split("/")[1]));
  const comCliente = d.clientes.some((c) => c.nome !== "Sem cliente");
  return (
    <>
      <section aria-label="Resumo" className="relevo flex flex-col gap-2 rounded-3xl border border-borda bg-superficie p-5">
        <p className="text-sm text-texto-suave">{d.detalhe}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="numeros font-titulo text-[34px] leading-tight font-extrabold tracking-tight">{formatarUnidade(d.realizado, d.unidade)}</p>
          <p className="numeros text-sm text-texto-suave">{d.meta != null ? <>{palavraMeta} <b className="text-texto">{formatarUnidade(d.meta, d.unidade)}</b></> : "Sem meta no mês"}</p>
        </div>
        <p className="text-sm"><Conta d={d} /></p>
        {d.emAndamento && <p className="text-xs text-texto-suave">Período em andamento: conta o que já aconteceu até agora.</p>}
        {d.proprio && <p className="text-xs text-texto-suave">Só os seus registros.</p>}
        {d.filtros.length > 0 && (
          <ul aria-label="Filtros" className="flex flex-wrap gap-2 pt-1">
            {d.filtros.map((x) => (
              <li key={x.campo}>
                <Link prefetch={false} href={sem(x.campo)} aria-label={`Tirar o filtro ${x.rotulo}`} className="fundo-primaria-suave inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-primaria-texto">
                  {x.rotulo} <span aria-hidden="true">×</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div id="grupos" className="grid scroll-mt-24 gap-4 lg:grid-cols-2">
        {d.grupos.length > 1 && <Subtotais id="por-grupo" titulo="Por origem" itens={d.grupos} d={d} total={totalBarra(d.grupos)} link={(nome) => com({ grupo: nome })} />}
        {comCliente && <Subtotais id="por-cliente" titulo={`Por cliente (${d.clientes.length})`} itens={d.clientes} d={d} total={totalBarra(d.clientes)} link={(nome) => com({ cliente: nome })} />}
      </div>

      <section aria-labelledby="registros" className="relevo flex flex-col gap-3 rounded-3xl border border-borda bg-superficie p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="registros" className="text-[12px] font-bold tracking-wide text-texto-suave uppercase">Registros que formam o número</h2>
          <p className="text-xs text-texto-suave">{d.linhas.length} registro(s){d.linhas.length > linhas.length ? `; mostrando os ${linhas.length} mais recentes` : ""}</p>
        </div>
        {linhas.length === 0 ? <p className="text-sm text-texto-suave">Nenhum registro neste mês.</p> : (
          <ul className="divide-y divide-borda">
            <li aria-hidden="true" className="hidden grid-cols-[4.5rem_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_8rem] gap-3 pb-2 text-xs font-semibold text-texto-suave md:grid">
              <span>Data</span><span>Registro</span><span>Cliente</span><span>Origem</span><span className="text-right">{emReais(d) ? "Valor" : ""}</span>
            </li>
            {linhas.map((l, i) => {
              const titulo = <>{l.descricao}{l.referencia && <span className="ml-1.5 text-xs font-normal whitespace-nowrap text-texto-suave">{l.referencia}</span>}</>;
              return (
                <li key={`${l.referencia ?? ""}-${l.data.getTime()}-${i}`} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 py-2.5 text-sm md:grid-cols-[4.5rem_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_8rem] md:items-center">
                  <span className="numeros order-3 text-xs text-texto-suave md:order-none md:text-sm">{dataCurta(l.data)}</span>
                  <span className="order-1 min-w-0 font-semibold md:order-none">
                    {podeAbrir(l.href) ? <Link prefetch={false} href={l.href!} className="block py-2 underline decoration-borda-forte underline-offset-2 hover:decoration-texto md:py-0">{titulo}</Link> : titulo}
                  </span>
                  <span className="order-4 min-w-0 truncate text-xs text-texto-suave md:order-none md:text-sm md:text-texto">{l.cliente ?? "—"}</span>
                  <span className="order-5 col-span-2 md:order-none md:col-span-1"><Selo tom={l.grupo === "Fora do prazo" || l.grupo === "Voltou em garantia" ? "perigo" : "neutro"}>{l.grupo}</Selo></span>
                  <span className="numeros order-2 text-right font-bold md:order-none">{emReais(d) ? <>{d.chave === "MARGEM" && l.grupo !== GRUPO_RECEITA ? "− " : ""}{valorLinha(l.valor)}</> : null}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
