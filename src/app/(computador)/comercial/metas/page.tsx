import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { extrato, listarRegras, ranking } from "@/servicos/comissoes";
import { listarLinhas } from "@/servicos/configuracao";
import { formatarCentavos, centavosParaReais } from "@/lib/dinheiro";
import { agoraMs } from "@/lib/tempo";
import { apagarRegra, copiarMetas, pagar, salvarMetas, salvarRegra } from "./acoes";
import { painelComercial } from "@/servicos/desempenho";

const ROTULO_CAMPO = { VISITAS: "Visitas", PROPOSTAS: "Propostas", CONTRATOS: "Contratos", AGENDAMENTOS: "Agendamentos" } as const;

export const metadata: Metadata = { title: "Metas e comissão" };

const STATUS = { PREVISTA: ["Prevista", "neutro"], LIBERADA: ["A receber", "destaque"], PAGA: ["Paga", "primaria"], CANCELADA: ["Cancelada", "neutro"], ESTORNO: ["Estorno", "perigo"] } as const;
const MARCO = { CONTRATO: "Contrato", PAGAMENTO: "Pagamento", CONCLUSAO: "Conclusão" };

function mesAtual() {
  return new Date(agoraMs()).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
}

type LinhaRanking = Awaited<ReturnType<typeof ranking>>["externos"][number];

function Tabela({ titulo, itens, gestao, mes }: { titulo: string; itens: LinhaRanking[]; gestao: boolean; mes: string }) {
  return (
    <Cartao titulo={titulo} idTitulo={titulo}>
      {itens.length === 0 ? <p className="text-texto-suave">Sem vendedores.</p> : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={titulo}>
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="text-left text-texto-suave"><th className="py-2 font-medium">#</th><th className="font-medium">Vendedor</th><th className="text-right font-medium">Vendido</th><th className="text-right font-medium">Conversão</th><th className="text-right font-medium">Meta</th></tr></thead>
            <tbody className="numeros">
              {itens.map((x, i) => (
                <tr key={x.vendedorId} className="border-t border-borda">
                  <td className="py-2.5">{i + 1}º</td>
                  <th scope="row" className="text-left font-semibold">{gestao ? <Link className="hover:underline" href={`/comercial/metas?mes=${mes}&v=${x.vendedorId}`}>{x.nome}</Link> : x.nome}</th>
                  <td className="text-right">{formatarCentavos(x.vendidoCentavos)}</td>
                  <td className="text-right">{x.enviados ? `${Math.round(x.conversao * 100)}% (${x.aprovados}/${x.enviados})` : "—"}</td>
                  <td className="text-right">{x.metaCentavos ? `${Math.round(x.atingido * 100)}% de ${formatarCentavos(x.metaCentavos)}` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Cartao>
  );
}

export default async function Metas({ searchParams }: PageProps<"/comercial/metas">) {
  const ctx = await exigirModulo("comercial");
  const sp = await searchParams;
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : mesAtual();
  const gestao = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO");
  const vendedorId = gestao && typeof sp.v === "string" ? sp.v : ctx.usuarioId;
  const defineMetas = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL");
  const [r, ex, regras, linhas, painel] = await Promise.all([ranking(ctx, mes), extrato(ctx, vendedorId), gestao ? listarRegras(ctx) : [], gestao ? listarLinhas(ctx) : [], defineMetas ? painelComercial(ctx, mes, new Date(agoraMs())) : null]);
  const todos = [...r.externos, ...r.internos];
  const eu = todos.find((x) => x.vendedorId === vendedorId);
  const nomeLinha = Object.fromEntries(linhas.map((l) => [l.id, l.nome]));
  return (
    <>
      <CabecalhoPagina sobretitulo="Comercial" titulo="Metas e comissão" acoes={
        <form className="flex items-end gap-2" action="/comercial/metas">
          <div><label htmlFor="mes" className="text-sm font-semibold">Mês</label><input id="mes" name="mes" type="month" defaultValue={mes} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></div>
          <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver</button>
        </form>
      } />
      <AbasComercial atual="/comercial/metas" perfis={ctx.perfis} />
      <section aria-label="Comissão" className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Indicador rotulo={vendedorId === ctx.usuarioId ? "Minha meta no mês" : `Meta de ${eu?.nome ?? ""}`} valor={eu?.metaCentavos ? `${Math.round(eu.atingido * 100)}%` : "—"} detalhe={eu ? `${formatarCentavos(eu.vendidoCentavos)} vendidos` : "Sem vendas"} tom="primaria" />
        <Indicador rotulo="Comissão a receber" valor={formatarCentavos(ex.resumo.aReceberCentavos)} detalhe="Liberada, menos estornos" tom={ex.resumo.aReceberCentavos < 0 ? "destaque" : undefined} />
        <Indicador rotulo="Prevista" valor={formatarCentavos(ex.resumo.previstoCentavos)} detalhe="Libera no pagamento e na conclusão" />
        <Indicador rotulo="Já paga" valor={formatarCentavos(ex.resumo.pagoCentavos)} detalhe="Total pago até hoje" />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Tabela titulo="Ranking externos" itens={r.externos} gestao={gestao} mes={mes} />
        <Tabela titulo="Ranking internos" itens={r.internos} gestao={gestao} mes={mes} />
      </div>
      <Cartao titulo={`Extrato${vendedorId !== ctx.usuarioId && eu ? ` de ${eu.nome}` : ""}`} idTitulo="extrato" acao={
        temPerfil(ctx.perfis, "DONO", "FINANCEIRO") && vendedorId !== ctx.usuarioId ? (
          <Formulario acao={pagar} className="flex items-center gap-2"><input type="hidden" name="vendedorId" value={vendedorId} /><BotaoEnviar>Pagar comissões liberadas</BotaoEnviar></Formulario>
        ) : null
      }>
        {ex.parcelas.length === 0 ? <p className="text-texto-suave">Nenhuma comissão ainda.</p> : (
          <ul className="divide-y divide-borda text-sm">
            {ex.parcelas.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><Link className="font-semibold hover:underline" href={`/comercial/orcamentos/${p.orcamento.id}`}>#{p.orcamento.numero} {p.orcamento.titulo}</Link> <span className="text-texto-suave">· {p.orcamento.cliente.nome} · {MARCO[p.marco]}</span></span>
                <span className="flex items-center gap-2"><span className="numeros font-semibold">{formatarCentavos(p.valorCentavos)}</span><Selo tom={STATUS[p.status][1]}>{STATUS[p.status][0]}</Selo></span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
      {temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL") && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Cartao titulo="Metas do mês" idTitulo="metas" acao={
            <Formulario acao={copiarMetas}><input type="hidden" name="mes" value={mes} /><BotaoEnviar variante="contorno" className="text-sm">Copiar do mês anterior</BotaoEnviar></Formulario>
          }>
            <p className="mb-3 text-sm text-texto-suave">Campo vazio mantém a meta atual; zero remove. Externos: vendas (R$), visitas, propostas e vendas (qtd). Internos: visitas agendadas para o externo, propostas, vendas (R$) e vendas (qtd).</p>
            <ul className="flex flex-col gap-3">
              {(painel?.vendedores ?? []).map((v) => {
                const meta = (i: string) => v.cartoes.find((c) => c.indicador === i)?.progresso.meta ?? 0;
                const campos = v.tipo === "EXTERNO" ? (["VISITAS", "PROPOSTAS", "CONTRATOS"] as const) : (["AGENDAMENTOS", "PROPOSTAS", "CONTRATOS"] as const);
                return (
                  <li key={v.id} className="rounded-xl bg-fundo p-3">
                    <Formulario acao={salvarMetas} rotulo={`Metas de ${v.nome}`}>
                      <input type="hidden" name="vendedorId" value={v.id} /><input type="hidden" name="mes" value={mes} />
                      <p className="mb-2 text-sm font-semibold">{v.nome} <span className="font-normal text-texto-suave">· {v.tipo === "EXTERNO" ? "externo" : "interno"}</span></p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <Campo rotulo="Vendas (R$)" nome="FATURAMENTO" idCampo={`meta-${v.id}-fat`} inputMode="decimal" defaultValue={meta("FATURAMENTO") ? centavosParaReais(meta("FATURAMENTO")) : ""} />
                        {campos.map((i) => (
                          <Campo key={i} rotulo={ROTULO_CAMPO[i]} nome={i} idCampo={`meta-${v.id}-${i}`} inputMode="numeric" defaultValue={meta(i) ? String(meta(i)) : ""} />
                        ))}
                      </div>
                      <div className="mt-2"><BotaoEnviar variante="contorno" className="text-sm">Salvar metas</BotaoEnviar></div>
                    </Formulario>
                  </li>
                );
              })}
            </ul>
          </Cartao>
          <Cartao titulo="Regras de comissão" idTitulo="regras">
            <ul className="mb-4 flex flex-col gap-2 text-sm">
              {regras.map((g) => (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-fundo p-2.5">
                  <span><b>{g.tipoVendedor === "EXTERNO" ? "Externo" : "Interno"}</b> · {g.linhaId ? nomeLinha[g.linhaId] : "todas as linhas"} · {g.percentual.toLocaleString("pt-BR")}% · {g.percContrato}/{g.percPagamento}/{g.percConclusao}</span>
                  <Formulario acao={apagarRegra}><input type="hidden" name="id" value={g.id} /><BotaoEnviar variante="contorno" className="text-sm">Remover</BotaoEnviar></Formulario>
                </li>
              ))}
              {regras.length === 0 && <li className="text-texto-suave">Sem regras: nenhuma comissão é gerada.</li>}
            </ul>
            <Formulario acao={salvarRegra} className="grid gap-3 sm:grid-cols-2" rotulo="Nova regra de comissão">
              <Selecao rotulo="Perfil" nome="tipoVendedor" opcoes={[{ valor: "EXTERNO", rotulo: "Vendedor externo" }, { valor: "INTERNO", rotulo: "Vendedor interno" }]} />
              <Selecao rotulo="Linha" nome="linhaId" vazio="Todas (padrão)" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} />
              <Campo rotulo="% sobre a venda" nome="percentual" inputMode="decimal" />
              <Campo rotulo="% no contrato" nome="percContrato" type="number" defaultValue={30} />
              <Campo rotulo="% no pagamento" nome="percPagamento" type="number" defaultValue={40} />
              <Campo rotulo="% na conclusão" nome="percConclusao" type="number" defaultValue={30} />
              <div><BotaoEnviar>Salvar regra</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        </div>
      )}
    </>
  );
}
