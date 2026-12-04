import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { percentual } from "@/lib/formato";
import { lerPeriodo, PERIODOS } from "@/lib/periodo";
import { agoraMs } from "@/lib/tempo";
import { CATEGORIAS, PERIODO_MAXIMO_DIAS, contasEmAberto, listarLancamentos, resultado, ROTULO_ORIGEM } from "@/servicos/financeiro";
import { listarLinhas } from "@/servicos/configuracao";
import { ROTULO_ORIGEM_CUSTO, ROTULO_ORIGEM_RECEITA } from "@/servicos/placar";
import { hrefDetalhe } from "@/lib/detalhe";
import { acaoLancamento, novoLancamento } from "./acoes";
import { CalendarClock, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { SeletorPeriodo } from "@/components/ds";
import { estiloAtual } from "@/lib/tema/empresa";

export const metadata: Metadata = { title: "Financeiro gerencial" };

export default async function Financeiro({ searchParams }: PageProps<"/financeiro">) {
  const ctx = await exigirModulo("financeiro");
  const agora = new Date(agoraMs());
  const sp = await searchParams;
  const pedido = lerPeriodo(sp, agora);
  // Período longo demais volta para o mês atual (em vez de página de erro).
  const p = pedido.ate.getTime() - pedido.de.getTime() > PERIODO_MAXIMO_DIAS * 86_400_000 ? lerPeriodo({}, agora) : pedido;
  const [r, lancamentos, abertas, linhas, estilo] = await Promise.all([resultado(ctx, p.de, p.ate), listarLancamentos(ctx, p.de, p.ate), contasEmAberto(ctx, agora), listarLinhas(ctx, {}), estiloAtual()]);
  const porOrigem = Object.entries(
    r.movimentos.reduce<Record<string, { tipo: string; valor: number }>>((acc, m) => {
      const k = `${m.tipo}|${m.origem}`;
      (acc[k] ??= { tipo: m.tipo, valor: 0 }).valor += m.valorCentavos;
      return acc;
    }, {}),
  ).map(([k, v]) => {
    const origem = k.split("|")[1] as keyof typeof ROTULO_ORIGEM;
    // mesmo rótulo de grupo do detalhe, para o link já abrir filtrado
    const grupo = v.tipo === "RECEITA" ? ROTULO_ORIGEM_RECEITA[origem] : ROTULO_ORIGEM_CUSTO[origem];
    return { origem: ROTULO_ORIGEM[origem], grupo, ...v };
  });
  const qs = p.chave === "personalizado" ? `de=${p.deIso}&ate=${p.ateIso}` : `p=${p.chave}`;
  const nomeLinha = (id: string | null) => linhas.find((l) => l.id === id)?.nome ?? "—";
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Gerencial · não é fiscal · {p.rotulo}</>}
        titulo="Financeiro gerencial"
        acoes={<BotaoLink href={`/financeiro/exportar?${qs}`}>Exportar planilha</BotaoLink>}
      />
      {estilo === "moderno" ? (
        <div className="flex flex-wrap items-start gap-3">
          <SeletorPeriodo atual={PERIODOS.find((x) => x.v === p.chave)?.r ?? p.rotulo} itens={PERIODOS.map((x) => ({ href: `/financeiro?p=${x.v}`, rotulo: x.r, atual: p.chave === x.v }))} />
          <details className="group" open={p.chave === "personalizado"}>
            <summary className="vidro-flutuante flex min-h-11 cursor-pointer list-none items-center rounded-xl px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">Outro período</summary>
            <form className="mt-2 flex flex-wrap items-end gap-2" aria-label="Período personalizado">
              <label className="flex flex-col text-sm">De<input type="date" name="de" defaultValue={p.deIso} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
              <label className="flex flex-col text-sm">Até<input type="date" name="ate" defaultValue={p.ateIso} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
              <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 text-sm font-semibold">Ver</button>
            </form>
          </details>
        </div>
      ) : (
      <nav aria-label="Período" className="flex flex-wrap items-end gap-2">
        {PERIODOS.map((x) => (
          <Link key={x.v} href={`/financeiro?p=${x.v}`} aria-current={p.chave === x.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${p.chave === x.v ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{x.r}</Link>
        ))}
        <form className="flex flex-wrap items-end gap-2" aria-label="Período personalizado">
          <label className="flex flex-col text-sm">De<input type="date" name="de" defaultValue={p.deIso} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
          <label className="flex flex-col text-sm">Até<input type="date" name="ate" defaultValue={p.ateIso} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
          <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 text-sm font-semibold">Ver</button>
        </form>
      </nav>
      )}
      <section aria-label="Resumo do período" className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${estilo === "moderno" ? "2xl:grid-cols-4" : "xl:grid-cols-4"}`}>
        <Indicador icone={TrendingUp} href={hrefDetalhe("RECEITA", qs)} rotulo="Receita" valor={formatarCentavos(r.receitaCentavos)} detalhe="OS, obras, contratos, laudos e avulsos" />
        <Indicador icone={TrendingDown} href={hrefDetalhe("DESPESAS", qs)} rotulo="Custos" valor={formatarCentavos(r.custoCentavos)} detalhe="Material, mão de obra, frota e despesas" />
        <Indicador icone={Scale} progresso={r.margem === null ? null : Math.max(0, r.margem)} href={hrefDetalhe("MARGEM", qs)} rotulo="Resultado" valor={formatarCentavos(r.receitaCentavos - r.custoCentavos)} detalhe={r.margem === null ? "Sem receita no período" : `Margem ${percentual(r.margem)}`} tom={r.receitaCentavos - r.custoCentavos < 0 ? "destaque" : "primaria"} />
        <Indicador icone={CalendarClock} href={abertas.some((a) => a.atrasado && a.tipo === "RECEITA") ? "/financeiro/inadimplencia" : "#lancamentos"} rotulo="Contas em aberto" valor={String(abertas.length)} detalhe={`${abertas.filter((a) => a.atrasado).length} vencida(s)`} tom={abertas.some((a) => a.atrasado) ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Por linha de serviço" idTitulo="linhas">
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="linhas">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="text-left text-texto-suave"><th scope="col" className="px-1.5 py-2 font-medium">Linha</th><th scope="col" className="px-1.5 py-2 font-medium">Receita</th><th scope="col" className="px-1.5 py-2 font-medium">Custo</th><th scope="col" className="px-1.5 py-2 font-medium">Margem</th><th scope="col" className="px-1.5 py-2 font-medium">Ticket médio</th></tr></thead>
              <tbody className="numeros">
                {r.porLinha.map((l) => (
                  <tr key={l.id ?? "sem"} className="border-t border-borda">
                    <th scope="row" className="px-1.5 py-2 text-left font-semibold">{l.id ? <Link prefetch={false} className="inline-flex min-h-11 items-center underline decoration-borda-forte hover:decoration-texto" href={hrefDetalhe("RECEITA", qs, { linha: l.id })}>{l.nome}</Link> : l.nome}</th>
                    <td className="px-1.5 py-2">{l.id ? <Link prefetch={false} className="underline decoration-borda-forte hover:decoration-texto" href={hrefDetalhe("RECEITA", qs, { linha: l.id })}>{formatarCentavos(l.receitaCentavos)}</Link> : formatarCentavos(l.receitaCentavos)}</td>
                    <td className="px-1.5 py-2">{l.id ? <Link prefetch={false} className="underline decoration-borda-forte hover:decoration-texto" href={hrefDetalhe("DESPESAS", qs, { linha: l.id })}>{formatarCentavos(l.custoCentavos)}</Link> : formatarCentavos(l.custoCentavos)}</td>
                    <td className="px-1.5 py-2">{l.margem === null ? "—" : percentual(l.margem)}</td>
                    <td className="px-1.5 py-2">{l.ticketMedioCentavos === null ? "—" : formatarCentavos(l.ticketMedioCentavos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {r.porLinha.length === 0 && <p className="py-2 text-texto-suave">Nenhum registro no período.</p>}
          </div>
          <p className="mt-2 text-xs text-texto-suave">Custos sem linha (frota, aluguel…) são rateados pela receita de cada linha; o detalhe do custo mostra só o custo direto da linha.</p>
        </Cartao>
        <Cartao titulo="Origem e destino dos valores" idTitulo="origens">
          <ul className="divide-y divide-borda">
            {porOrigem.map((o) => (
              <li key={`${o.tipo}${o.origem}`} className="relative -mx-2 flex min-h-11 items-center justify-between gap-2 rounded-xl px-2 hover:bg-fundo">
                <span><Link prefetch={false} href={hrefDetalhe(o.tipo === "RECEITA" ? "RECEITA" : "DESPESAS", qs, { grupo: o.grupo })} className="underline decoration-borda-forte after:absolute after:inset-0 hover:decoration-texto">{o.origem}</Link> <Selo tom={o.tipo === "RECEITA" ? "primaria" : "neutro"}>{o.tipo === "RECEITA" ? "receita" : "custo"}</Selo></span>
                <span className="numeros font-semibold">{formatarCentavos(o.valor)}</span>
              </li>
            ))}
          </ul>
          {porOrigem.length === 0 && <p className="text-texto-suave">Nenhum registro no período.</p>}
        </Cartao>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Lançamentos manuais do período" idTitulo="lancamentos" className="xl:col-span-3">
          <p className="mb-2 text-sm text-texto-suave">Apenas valores não gerados pelo sistema (aluguel, folha, marketing…). OS, obras, contratos e frota são lançados automaticamente.</p>
          {abertas.length > 0 && (
            <>
              <h3 className="mt-2 font-semibold">Em aberto</h3>
              <ul className="divide-y divide-borda">
                {abertas.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{l.descricao} · vence {fmtData.format(l.vencimento!)} {l.atrasado && <Selo tom="destaque">vencida</Selo>}</span>
                    <span className="flex items-center gap-2">
                      <span className="numeros font-semibold">{formatarCentavos(l.valorCentavos)}</span>
                      <Formulario acao={acaoLancamento} rotulo={`Baixar ${l.descricao}`}>
                        <input type="hidden" name="id" value={l.id} />
                        <BotaoEnviar variante="contorno" name="acao" value="pagar">Dar baixa</BotaoEnviar>
                      </Formulario>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <h3 className="mt-3 font-semibold">Do período</h3>
          {lancamentos.length === 0 ? <p className="text-texto-suave">Nenhum.</p> : (
            <ul className="divide-y divide-borda">
              {lancamentos.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>
                    <span className="font-semibold">{l.descricao}</span>
                    <span className="block text-sm text-texto-suave">{fmtData.format(l.competencia)} · {l.categoria} · {nomeLinha(l.linhaId)}{l.referencia ? ` · ref. ${l.referencia}` : ""}{l.pagoEm ? ` · pago ${fmtData.format(l.pagoEm)}` : ""}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={`numeros font-semibold ${l.tipo === "DESPESA" ? "" : "text-primaria-texto"}`}>{l.tipo === "DESPESA" ? "−" : "+"}{formatarCentavos(l.valorCentavos)}</span>
                    <Formulario acao={acaoLancamento} rotulo={`Cancelar ${l.descricao}`}>
                      <input type="hidden" name="id" value={l.id} />
                      <BotaoEnviar variante="contorno" name="acao" value="cancelar">Cancelar</BotaoEnviar>
                    </Formulario>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Novo lançamento" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoLancamento} className="grid grid-cols-2 gap-3" rotulo="Novo lançamento">
            <div className="col-span-2">
              <Selecao rotulo="Tipo e categoria" nome="categoria" opcoes={[
                ...CATEGORIAS.DESPESA.map((c) => ({ valor: `DESPESA|${c}`, rotulo: `Despesa: ${c}` })),
                ...CATEGORIAS.RECEITA.map((c) => ({ valor: `RECEITA|${c}`, rotulo: `Receita: ${c}` })),
              ]} />
            </div>
            <div className="col-span-2"><Campo rotulo="Descrição" nome="descricao" /></div>
            <Campo rotulo="Valor (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" />
            <Campo rotulo="Competência" nome="competencia" type="date" defaultValue={p.chave === "mes" ? undefined : p.deIso} />
            <Campo rotulo="Vencimento" nome="vencimento" type="date" />
            <Campo rotulo="Pago em" nome="pagoEm" type="date" />
            <Selecao rotulo="Linha" nome="linhaId" vazio="Geral (rateia)" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} />
            <Campo rotulo="Referência" nome="referencia" ajuda="Nº no sistema fiscal" />
            <div className="col-span-2"><BotaoEnviar>Lançar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
