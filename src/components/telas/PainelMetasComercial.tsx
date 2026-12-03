import Link from "next/link";
import { Cartao, Selo } from "@/components/ui/primitivos";
import type { DesempenhoVendedor, TotalIndicador } from "@/servicos/desempenho";
import type { DiasUteis } from "@/lib/metas-calculo";
import { BarraMeta, CartaoMetaVisual, CartaoNumero, GradeMetas, SITUACAO, formatarValor } from "./Metas";

const pct = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);
const minutos = (m: number | null) => (m == null ? "—" : m < 60 ? `${Math.round(m)} min` : `${(m / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} h`);

export function RitmoDoMes({ dias }: { dias: DiasUteis }) {
  return (
    <p className="text-sm text-texto-suave">
      {dias.decorridos} de {dias.total} dias úteis decorridos · {dias.restantes} restantes. A marca na barra indica o esperado até hoje.
    </p>
  );
}

/** Dashboard do vendedor (externo ou interno). */
export function PainelVendedor({ d, dias }: { d: DesempenhoVendedor; dias: DiasUteis }) {
  return (
    <section aria-label={`Metas de ${d.nome}`} className="flex flex-col gap-3">
      <RitmoDoMes dias={dias} />
      <GradeMetas>
        {d.cartoes.map((c) => <CartaoMetaVisual key={c.indicador} titulo={c.titulo} progresso={c.progresso} dinheiro={c.dinheiro} />)}
      </GradeMetas>
      <GradeMetas>
        <CartaoNumero titulo="Taxa de fechamento" valor={pct(d.taxaFechamento)} detalhe="Propostas enviadas no mês que viraram venda" />
        {d.tipo === "INTERNO" && (
          <>
            <CartaoNumero titulo="Comparecimento" valor={pct(d.comparecimento)} detalhe="Visitas agendadas por você que aconteceram" />
            <CartaoNumero titulo="Tempo de resposta ao lead" valor={minutos(d.respostaLeadMin)} detalhe={d.respostaNoPrazo == null ? "Sem leads respondidos no mês" : `${pct(d.respostaNoPrazo)} dentro do prazo`} />
          </>
        )}
      </GradeMetas>
    </section>
  );
}

type Painel = {
  mes: string;
  dias: DiasUteis;
  empresa: TotalIndicador[];
  vendedores: DesempenhoVendedor[];
  funil: { nome: string; quantidade: number; conversao: number | null }[];
  perdas: { leads: { motivo: string; quantidade: number }[]; orcamentos: { motivo: string; quantidade: number }[] };
};

/** Dashboard do gestor comercial e da diretoria. */
export function PainelGestorComercial({ p }: { p: Painel }) {
  const maiorFunil = Math.max(1, ...p.funil.map((e) => e.quantidade));
  const externos = p.vendedores.filter((v) => v.tipo === "EXTERNO");
  const visitas = (v: DesempenhoVendedor) => v.cartoes.find((c) => c.indicador === "VISITAS")!.progresso;
  const maiorVisitas = Math.max(1, ...externos.map((v) => Math.max(visitas(v).meta, visitas(v).realizado)));
  const colunas = ["FATURAMENTO", "VISITAS", "PROPOSTAS", "CONTRATOS", "AGENDAMENTOS"] as const;
  return (
    <>
      <section aria-labelledby="meta-empresa" className="flex flex-col gap-3">
        <h2 id="meta-empresa" className="text-lg font-bold">Meta da empresa</h2>
        <RitmoDoMes dias={p.dias} />
        <GradeMetas>
          {p.empresa.filter((e) => e.indicador !== "AGENDAMENTOS").map((e) => <CartaoMetaVisual key={e.indicador} titulo={e.titulo} progresso={e.progresso} dinheiro={e.dinheiro} />)}
        </GradeMetas>
      </section>

      <Cartao titulo="Metas por vendedor" idTitulo="por-vendedor">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Metas por vendedor">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="text-left text-texto-suave">
                <th className="py-2 font-medium">Vendedor</th>
                <th className="font-medium">Faturamento</th>
                <th className="font-medium">Visitas</th>
                <th className="font-medium">Propostas</th>
                <th className="font-medium">Contratos</th>
                <th className="font-medium">Agendamentos</th>
                <th className="font-medium">Fechamento</th>
              </tr>
            </thead>
            <tbody className="numeros">
              {p.vendedores.map((v) => (
                <tr key={v.id} className="border-t border-borda align-top">
                  <th scope="row" className="py-3 pr-3 text-left font-semibold">
                    <Link className="hover:underline" href={`/comercial/desempenho?mes=${p.mes}&v=${v.id}`}>{v.nome}</Link>
                    <span className="block text-xs font-normal text-texto-suave">{v.tipo === "EXTERNO" ? "Externo" : "Interno"}</span>
                  </th>
                  {colunas.map((i) => {
                    const c = v.cartoes.find((x) => x.indicador === i);
                    if (!c) return <td key={i} className="py-3 pr-3 text-texto-suave">—</td>;
                    const s = SITUACAO[c.progresso.situacao];
                    return (
                      <td key={i} className="min-w-32 py-3 pr-3">
                        <span className="font-semibold">{formatarValor(c.progresso.realizado, c.dinheiro)}</span>
                        <span className="text-xs text-texto-suave">{c.progresso.meta ? ` / ${formatarValor(c.progresso.meta, c.dinheiro)}` : " · sem meta"}</span>
                        <div className="mt-1.5"><BarraMeta progresso={c.progresso} rotulo={`${c.titulo} de ${v.nome}`} fina /></div>
                        {c.progresso.meta > 0 && <span className="mt-1 block text-xs text-texto-suave">{s.rotulo}</span>}
                      </td>
                    );
                  })}
                  <td className="py-3">{pct(v.taxaFechamento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>

      <div className="grid gap-4 xl:grid-cols-2">
        <Cartao titulo="Visitas: meta × realizadas" idTitulo="visitas-meta">
          {externos.length === 0 ? <p className="text-texto-suave">Sem vendedores externos.</p> : (
            <ul className="flex flex-col gap-3">
              {externos.map((v) => {
                const x = visitas(v);
                return (
                  <li key={v.id}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-semibold">{v.nome}</span>
                      <span className="numeros text-texto-suave">{x.realizado} de {x.meta || "—"}</span>
                    </div>
                    <div className="mt-1 flex flex-col gap-1" role="img" aria-label={`${v.nome}: ${x.realizado} visitas realizadas, meta ${x.meta || "não definida"}`}>
                      <div className="h-3 rounded-full bg-primaria" style={{ width: `${(x.realizado / maiorVisitas) * 100}%`, minWidth: x.realizado ? "0.5rem" : 0 }} />
                      <div className="h-3 rounded-full border border-dashed border-borda-forte" style={{ width: `${(x.meta / maiorVisitas) * 100}%` }} />
                    </div>
                  </li>
                );
              })}
              <li className="flex gap-4 text-xs text-texto-suave">
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-5 rounded-full bg-primaria" /> Realizadas</span>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-2.5 w-5 rounded-full border border-dashed border-borda-forte" /> Meta</span>
              </li>
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Funil do mês" idTitulo="funil-mes">
          <ol className="flex flex-col gap-3">
            {p.funil.map((e) => (
              <li key={e.nome}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold">{e.nome}</span>
                  <span className="numeros text-texto-suave">{e.quantidade}{e.conversao != null ? ` · ${pct(e.conversao)} da etapa anterior` : ""}</span>
                </div>
                <div className="mt-1 h-4 rounded-lg bg-fundo">
                  <div className="h-full rounded-lg bg-secundaria" style={{ width: `${(e.quantidade / maiorFunil) * 100}%`, minWidth: e.quantidade ? "0.5rem" : 0 }} />
                </div>
              </li>
            ))}
          </ol>
        </Cartao>
      </div>

      <Cartao titulo="Perdas por motivo" idTitulo="perdas">
        <div className="grid gap-4 sm:grid-cols-2">
          {([["Leads perdidos", p.perdas.leads], ["Orçamentos recusados", p.perdas.orcamentos]] as const).map(([titulo, lista]) => (
            <div key={titulo}>
              <h3 className="mb-2 text-sm font-semibold">{titulo}</h3>
              {lista.length === 0 ? <p className="text-sm text-texto-suave">Nenhum no mês.</p> : (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {lista.map((x) => <li key={x.motivo} className="flex justify-between gap-2"><span>{x.motivo}</span><Selo>{x.quantidade}</Selo></li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Cartao>
    </>
  );
}
