import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, Indicador } from "@/components/ui/primitivos";
import { formatarCentavos } from "@/lib/dinheiro";
import { percentual } from "@/lib/formato";
import { PERIODOS } from "@/lib/periodo";
import type { decidaHoje, indicadoresDono } from "@/servicos/indicadores";

/** Escala da barra de margem: 50% de margem preenche a barra toda. */
const MARGEM_CHEIA = 0.5;

export type DadosPainel = Awaited<ReturnType<typeof indicadoresDono>>;
export type ItensDecida = Awaited<ReturnType<typeof decidaHoje>>;

const ORIGEM: Record<string, string> = {
  WHATSAPP: "WhatsApp", TELEFONE: "Telefone", GOOGLE: "Google", PAGINA_BAIRRO: "Página do bairro", INDICACAO: "Indicação",
  INSTAGRAM: "Instagram", SITE: "Site", OUTRO: "Outro", SEM_ORIGEM: "Sem origem",
};
const ORGAO: Record<string, string> = { CEMIG: "Concessionária", PREFEITURA: "Prefeitura", BOMBEIROS: "Bombeiros", OUTRO: "Outro" };

const horas = (min: number) => `${Math.round(min / 60).toLocaleString("pt-BR")} h`;
const pct = (v: number | null) => (v === null ? "—" : percentual(v));
const centavosKm = (c: number | null) => (c === null ? "—" : `${formatarCentavos(c)}/km`);

function Barra({ valor }: { valor: number | null }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded bg-fundo shadow-[inset_0_1px_2px_rgb(23_33_26/0.12)]" aria-hidden="true">
        <div className="fundo-marca h-2 rounded" style={{ width: `${Math.max(0, Math.min(100, ((valor ?? 0) / MARGEM_CHEIA) * 100))}%` }} />
      </div>
      {pct(valor)}
    </div>
  );
}

/** Tabela do painel; `hrefs[i]` põe link no primeiro campo da linha i. */
function Tabela({ id, cabecalho, linhas, minimo = 520, hrefs }: { id: string; cabecalho: string[]; linhas: (string | ReactNode)[][]; minimo?: number; hrefs?: (string | undefined)[] }) {
  if (linhas.length === 0) return <p className="text-texto-suave">Nenhum registro no período.</p>;
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby={id}>
      <table className="w-full text-sm" style={{ minWidth: minimo }}>
        <thead>
          <tr className="text-left text-texto-suave">{cabecalho.map((c) => <th key={c} scope="col" className="px-1.5 py-2 font-medium">{c}</th>)}</tr>
        </thead>
        <tbody className="numeros">
          {linhas.map((l, i) => (
            <tr key={i} className={`border-t border-borda ${hrefs?.[i] ? "hover:bg-fundo" : ""}`}>
              {l.map((c, j) => (j === 0
                ? <th key={j} scope="row" className="px-1.5 py-2.5 text-left font-semibold">{hrefs?.[i] ? <Link prefetch={false} href={hrefs[i]!} className="inline-flex min-h-11 items-center underline decoration-borda-forte hover:decoration-texto">{c}</Link> : c}</th>
                : <td key={j} className="px-1.5 py-2.5">{c}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * `pode(slug)`: o perfil abre o módulo; `detalhe(chave, filtro)`: link do "de onde vem o número" (undefined sem acesso).
 */
export function PainelDono({ dados: d, decida, periodo, exportar, abas, pode = () => true, detalhe = () => undefined }: {
  dados: DadosPainel; decida: ItensDecida; periodo: { chave: string; rotulo: string }; exportar?: string; abas?: ReactNode;
  pode?: (slug: string) => boolean; detalhe?: (chave: string, filtro?: { pessoa?: string; linha?: string }) => string | undefined;
}) {
  const se = (slug: string, href: string) => (pode(slug) ? href : undefined);
  // Pendência que leva a uma tela que o perfil não abre fica de fora.
  const pendencias = decida.filter((x) => pode(x.href.split(/[/?#]/)[1]));
  const r = d.receitaPorLinha;
  const convLinha = (nome: string) => d.conversao.porLinha.find((c) => c.nome === nome)?.taxa ?? null;
  const orgaoTop = [...d.orgaos].sort((a, b) => b.diasOrgao - a.diasOrgao)[0];
  const caro = d.veiculosCaros[0];
  return (
    <>
      <CabecalhoPagina
        sobretitulo={periodo.rotulo}
        titulo="Indicadores do período"
        acoes={exportar ? <BotaoLink href={exportar}>Exportar planilha</BotaoLink> : undefined}
      />
      {abas}
      <nav aria-label="Período" className="flex flex-wrap gap-2">
        {PERIODOS.map((x) => (
          <Link key={x.v} href={`/painel?p=${x.v}`} aria-current={periodo.chave === x.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${periodo.chave === x.v ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{x.r}</Link>
        ))}
      </nav>

      <section aria-label="Resumo do período" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador href={detalhe("RECEITA")} rotulo="Receita no período" valor={formatarCentavos(r.receitaCentavos)} detalhe={r.margem === null ? "Sem receita ainda" : `Margem geral ${percentual(r.margem)}`} />
        <Indicador href={detalhe("CHEGADA")} rotulo="Plantão: chegada média" valor={d.plantao.mediaMin === null ? "—" : `${d.plantao.mediaMin} min`} detalhe={d.plantao.atendidos ? `${pct(d.plantao.dentroDoPrazo)} dentro do prazo · ${d.plantao.atendidos} chamados` : "Nenhum chamado atendido"} />
        <Indicador href={detalhe("RETRABALHO")} rotulo="Resolvido na 1ª visita" valor={pct(d.primeiraVisita.taxa)} detalhe={`Retrabalho ${pct(d.retrabalho.taxa)} · ${d.primeiraVisita.concluidas} OS`} />
        <Indicador href={detalhe("PROPOSTAS")} rotulo="Conversão de orçamento" valor={pct(d.conversao.geral.taxa)} detalhe={`${d.conversao.geral.aprovados} de ${d.conversao.geral.enviados} enviados`} />
      </section>

      <Cartao titulo="Resultado por linha de serviço" idTitulo="linhas">
        <Tabela id="linhas" minimo={640} hrefs={r.porLinha.map((l) => (l.id ? detalhe("RECEITA", { linha: l.id }) : undefined))} cabecalho={["Linha", "Receita", "Margem", "Atendimentos", "Ticket médio", "Conversão"]}
          linhas={r.porLinha.map((l) => [l.nome, formatarCentavos(l.receitaCentavos), <Barra key="m" valor={l.margem} />, String(l.atendimentos), l.ticketMedioCentavos === null ? "—" : formatarCentavos(l.ticketMedioCentavos), pct(convLinha(l.nome))])} />
        <p className="mt-2 text-xs text-texto-suave">Margem com material, mão de obra e, rateados pela receita, frota e despesas gerais.</p>
      </Cartao>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Cartao titulo="Equipe e operação de campo" idTitulo="equipe" className="lg:col-span-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Indicador href={se("pessoas", "/pessoas")} rotulo="Horas extras" valor={`${horas(d.horasExtras.minutos)} · ${formatarCentavos(d.horasExtras.centavos)}`}
              detalhe={d.horasExtras.semCustoHora.length ? `Sem custo-hora: ${d.horasExtras.semCustoHora.join(", ")}` : d.horasExtras.maior?.extraMin ? `Mais: ${d.horasExtras.maior.nome}` : "Pela jornada da empresa"} tom={d.horasExtras.minutos > 0 ? "destaque" : undefined} />
            <Indicador href={se("pessoas", "/pessoas")} rotulo="Produtividade da equipe" valor={pct(d.produtividade.taxa)} detalhe="do tempo de ponto em OS (plantão à parte)" tom="primaria" />
            <Indicador href={se("frota", "/frota")} rotulo="Custo por km da frota" valor={centavosKm(d.frota.mediaPorKmCentavos)} detalhe="Combustível + manutenção ÷ km" />
            <Indicador href={se("frota", caro ? `/frota/${caro.id}` : "/frota")} rotulo="Veículo com manutenção cara" valor={caro ? caro.modelo : "Nenhum"} detalhe={caro ? `${caro.placa} · ${centavosKm(caro.custoPorKmCentavos)} (média ${centavosKm(d.frota.mediaPorKmCentavos)})` : "Todos perto da média"} tom={caro ? "destaque" : undefined} />
            <Indicador href={se("pessoas", "/pessoas/epi")} rotulo="Equipe em dia com segurança" valor={`${d.seguranca.emDia} de ${d.seguranca.total}`} detalhe={d.seguranca.pendentes.length ? `Pendente: ${d.seguranca.pendentes.map((p) => p.nome).slice(0, 3).join(", ")}` : "NR e EPI válidos"} tom={d.seguranca.pendentes.length ? "destaque" : "secundaria"} />
            <Indicador href={se("laudos", "/laudos/vencimentos")} rotulo="Laudos de clientes vencendo" valor={`${d.laudos.ate30 + d.laudos.ate60 + d.laudos.ate90}`} detalhe={`30/60/90 dias: ${d.laudos.ate30}/${d.laudos.ate60}/${d.laudos.ate90} · ${formatarCentavos(d.laudos.valorEmRiscoCentavos)} em renovação`} />
            <Indicador href={se("orgaos", "/orgaos")} rotulo="Parado em órgão externo" valor={orgaoTop ? `${orgaoTop.diasOrgao} dias` : "—"} detalhe={orgaoTop ? `${ORGAO[orgaoTop.orgao] ?? orgaoTop.orgao} · pendências internas ${orgaoTop.diasNossos} d` : "Sem processos no período"} />
            <Indicador href={se("comercial", "/comercial/leads")} rotulo="Canal que mais traz cliente" valor={d.origem.leadsPorCanal[0] ? ORIGEM[d.origem.leadsPorCanal[0].nome] ?? d.origem.leadsPorCanal[0].nome : "—"} detalhe={d.origem.leadsPorCanal[0] ? `${d.origem.leadsPorCanal[0].quantidade} leads no período` : "Sem leads no período"} />
          </div>
        </Cartao>

        <Cartao titulo="Decida hoje" idTitulo="decida" className="lg:col-span-2">
          {pendencias.length === 0 ? <p className="text-texto-suave">Nada pendente agora.</p> : (
            <ul className="flex flex-col gap-2">
              {pendencias.map((x) => (
                <li key={x.destaque}>
                  <Link prefetch={false} href={x.href} className="flex min-h-11 items-center gap-2 rounded-xl border border-borda px-3 py-2.5 hover:border-borda-forte hover:bg-fundo">
                    <span className="flex-1"><b>{x.destaque}</b> {x.texto}</span>
                    <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-texto-suave" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Conversão por vendedor" idTitulo="vendedores">
          <Tabela id="vendedores" minimo={420} hrefs={d.conversao.porVendedor.map((v) => detalhe("PROPOSTAS", { pessoa: v.id }))} cabecalho={["Vendedor", "Tipo", "Enviados", "Aprovados", "Conversão"]}
            linhas={d.conversao.porVendedor.map((v) => [v.nome, v.tipo, String(v.enviados), String(v.aprovados), pct(v.taxa)])} />
          {d.conversao.porOrigem.length > 0 && (
            <p className="mt-2 text-sm text-texto-suave">Por origem: {d.conversao.porOrigem.map((o) => `${ORIGEM[o.nome] ?? o.nome} ${pct(o.taxa)}`).join(" · ")}</p>
          )}
        </Cartao>
        <Cartao titulo="Margem por obra" idTitulo="obras">
          <Tabela id="obras" minimo={420} hrefs={d.margemPorObra.map((o) => se("projetos", `/projetos/${o.id}`))} cabecalho={["Obra", "Valor", "Custo", "Margem"]}
            linhas={d.margemPorObra.map((o) => [`#${o.numero} ${o.titulo}`, formatarCentavos(o.valorCentavos), formatarCentavos(o.custoCentavos), <Barra key="m" valor={o.margem} />])} />
        </Cartao>
        <Cartao titulo="Produtividade por técnico" idTitulo="tecnicos">
          <Tabela id="tecnicos" minimo={420} hrefs={d.produtividade.porTecnico.map((t) => se("pessoas", `/pessoas/${t.id}`))} cabecalho={["Técnico", "Ponto", "Em OS", "Produtividade", "Extras"]}
            linhas={d.produtividade.porTecnico.map((t) => [t.nome, horas(t.trabalhadoMin), horas(t.emOsMin), pct(t.produtividade), horas(t.extraMin)])} />
        </Cartao>
        <Cartao titulo="Origem dos clientes" idTitulo="origem">
          <Tabela id="origem" minimo={360} hrefs={[...new Set([...d.origem.leadsPorCanal, ...d.origem.vendasPorCanal].map((x) => x.nome))].map(() => se("comercial", "/comercial/leads"))} cabecalho={["Canal", "Leads", "Vendas"]}
            linhas={[...new Set([...d.origem.leadsPorCanal, ...d.origem.vendasPorCanal].map((x) => x.nome))].map((n) => [
              ORIGEM[n] ?? n, String(d.origem.leadsPorCanal.find((x) => x.nome === n)?.quantidade ?? 0), String(d.origem.vendasPorCanal.find((x) => x.nome === n)?.quantidade ?? 0),
            ])} />
          {d.origem.leadsPorBairro.length > 0 && <p className="mt-2 text-sm text-texto-suave">Bairros: {d.origem.leadsPorBairro.slice(0, 6).map((b) => `${b.nome} (${b.quantidade})`).join(" · ")}</p>}
        </Cartao>
        <Cartao titulo="Dias parados em órgão externo" idTitulo="orgaos">
          <Tabela id="orgaos" minimo={360} hrefs={d.orgaos.map(() => se("orgaos", "/orgaos"))} cabecalho={["Órgão", "Processos", "Aguardando o órgão", "Pendência interna"]}
            linhas={d.orgaos.map((o) => [ORGAO[o.orgao] ?? o.orgao, String(o.processos), `${o.diasOrgao} d`, `${o.diasNossos} d`])} />
        </Cartao>
        <Cartao titulo="Custo por km por veículo" idTitulo="frota">
          <Tabela id="frota" minimo={360} hrefs={d.frota.veiculos.map((v) => se("frota", `/frota/${v.id}`))} cabecalho={["Veículo", "Km", "Custo", "Por km"]}
            linhas={d.frota.veiculos.map((v) => [`${v.modelo} ${v.placa}`, v.km.toLocaleString("pt-BR"), formatarCentavos(v.custoCentavos), centavosKm(v.custoPorKmCentavos)])} />
        </Cartao>
      </div>
    </>
  );
}
