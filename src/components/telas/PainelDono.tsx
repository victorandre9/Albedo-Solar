import type { ReactNode } from "react";
import Link from "next/link";
import {
  BadgeCheck, BarChart3, Car, ChevronRight, Clock, Download, FileCheck2, Gauge, Landmark, Megaphone, ShieldCheck, Siren, Target, Truck,
} from "lucide-react";
import { BarraProgresso, BarrasHorizontais, BotaoIcone, CabecalhoSecao, CartaoDestaque, CartaoKpi, CartaoReceita, Painel, Segmentado, SeletorPeriodo, fmt } from "@/components/ds";
import type { Estilo } from "@/lib/tema/tema";
import { formatarCentavos } from "@/lib/dinheiro";
import { percentual } from "@/lib/formato";
import { PERIODOS } from "@/lib/periodo";
import { variacao } from "@/lib/comparativo";
import type { decidaHoje, indicadoresDono, resumoComparavel } from "@/servicos/indicadores";

/** Escala da barra de margem: 50% de margem preenche a barra toda. */
const MARGEM_CHEIA = 0.5;

export type DadosPainel = Awaited<ReturnType<typeof indicadoresDono>>;
export type ItensDecida = Awaited<ReturnType<typeof decidaHoje>>;
/** Mesmos números do resumo, no período anterior equivalente (`contra` diz qual). */
export type Comparativo = Awaited<ReturnType<typeof resumoComparavel>> & { contra: string };

const ORIGEM: Record<string, string> = {
  WHATSAPP: "WhatsApp", TELEFONE: "Telefone", GOOGLE: "Google", PAGINA_BAIRRO: "Página do bairro", INDICACAO: "Indicação",
  INSTAGRAM: "Instagram", SITE: "Site", OUTRO: "Outro", SEM_ORIGEM: "Sem origem",
};
const ORGAO: Record<string, string> = { CEMIG: "Concessionária", PREFEITURA: "Prefeitura", BOMBEIROS: "Bombeiros", OUTRO: "Outro" };

const horas = (min: number) => `${Math.round(min / 60).toLocaleString("pt-BR")} h`;
const pct = (v: number | null) => (v === null ? "—" : percentual(v));
const centavosKm = (c: number | null) => (c === null ? "—" : `${formatarCentavos(c)}/km`);

function Margem({ valor }: { valor: number | null }) {
  return (
    <div className="flex min-w-24 items-center gap-2">
      <div className="flex-1"><BarraProgresso valor={valor == null ? null : valor / MARGEM_CHEIA} rotulo="Margem" tom={valor != null && valor < 0 ? "perigo" : "primaria"} /></div>
      <span className="w-10 text-right">{pct(valor)}</span>
    </div>
  );
}

/**
 * Tabela no computador; no celular vira lista compacta (sem rolagem lateral).
 * `hrefs[i]` põe link no primeiro campo da linha i.
 */
function Tabela({ id, cabecalho, linhas, hrefs }: { id: string; cabecalho: string[]; linhas: (string | ReactNode)[][]; hrefs?: (string | undefined)[] }) {
  if (linhas.length === 0) return <p className="text-sm text-texto-suave">Nenhum registro no período.</p>;
  const titulo = (i: number, c: ReactNode) => (hrefs?.[i] ? <Link prefetch={false} href={hrefs[i]!} className="inline-flex min-h-11 items-center underline decoration-borda-forte underline-offset-2 hover:decoration-texto">{c}</Link> : c);
  return (
    <>
      <div className="hidden md:block" role="region" aria-labelledby={id}>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-texto-suave">{cabecalho.map((c) => <th key={c} scope="col" className="px-2 py-2 font-medium">{c}</th>)}</tr>
          </thead>
          <tbody className="numeros">
            {linhas.map((l, i) => (
              <tr key={i} className={`border-t border-borda ${hrefs?.[i] ? "hover:bg-fundo" : ""}`}>
                {l.map((c, j) => (j === 0
                  ? <th key={j} scope="row" className="px-2 py-1.5 text-left font-semibold">{titulo(i, c)}</th>
                  : <td key={j} className="px-2 py-1.5">{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="numeros divide-y divide-borda md:hidden">
        {linhas.map((l, i) => (
          <li key={i} className="py-2">
            <p className="text-sm font-semibold">{titulo(i, l[0])}</p>
            <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
              {l.slice(1).map((c, j) => (
                <div key={j} className="flex min-w-0 flex-col">
                  <dt className="text-xs text-texto-suave">{cabecalho[j + 1]}</dt>
                  <dd className="min-w-0">{c}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Dado do resumo no destaque verde (texto claro sobre fundo profundo). */
function Mini({ rotulo, valor, children, className = "" }: { rotulo: string; valor: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <dt className="text-xs opacity-80">{rotulo}</dt>
      <dd className="numeros text-base leading-none font-bold sm:text-lg">{valor}</dd>
      {children}
    </div>
  );
}

/**
 * Indicadores do período (tela de referência do Design System).
 * `pode(slug)`: o perfil abre o módulo; `detalhe(chave, filtro)`: link do "de onde vem o número" (undefined sem acesso).
 * `comparativo`: mesmos números no período anterior equivalente; sem ele, não há comparação na tela.
 */
export function PainelDono({ dados: d, decida, periodo, exportar, abas, comparativo, estilo = "classico", pode = () => true, detalhe = () => undefined }: {
  dados: DadosPainel; decida: ItensDecida; periodo: { chave: string; rotulo: string }; exportar?: string; abas?: ReactNode; comparativo?: Comparativo | null;
  /** Visual: o moderno muda a composição (cartão claro, indicadores em linha com anel). Números e links são os mesmos. */
  estilo?: Estilo;
  pode?: (slug: string) => boolean; detalhe?: (chave: string, filtro?: { pessoa?: string; linha?: string }) => string | undefined;
}) {
  const se = (slug: string, href: string) => (pode(slug) ? href : undefined);
  // Pendência que leva a uma tela que o perfil não abre fica de fora.
  const pendencias = decida.filter((x) => pode(x.href.split(/[/?#]/)[1]));
  const r = d.receitaPorLinha;
  const c = comparativo ?? null;
  const contra = c?.contra;
  const convLinha = (nome: string) => d.conversao.porLinha.find((x) => x.nome === nome)?.taxa ?? null;
  const orgaoTop = [...d.orgaos].sort((a, b) => b.diasOrgao - a.diasOrgao)[0];
  const caro = d.veiculosCaros[0];
  const resultado = r.receitaCentavos - r.custoCentavos;
  const canal = d.origem.leadsPorCanal[0];
  const laudos = d.laudos.ate30 + d.laudos.ate60 + d.laudos.ate90;
  const maiorReceita = Math.max(1, ...r.porLinha.map((l) => l.receitaCentavos));
  const g = d.conversao.geral;

  const moderno = estilo === "moderno";
  const paineis = (
    <>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Painel id="conversao" titulo="Conversão de orçamentos" detalhe="Enviados no período e quantos viraram venda">
          <BarrasHorizontais rotulo="Funil do período" itens={[
            { nome: "Enviados", fracao: g.enviados ? 1 : 0, valor: fmt(g.enviados, "inteiro") },
            { nome: "Aprovados", fracao: g.enviados ? g.aprovados / g.enviados : 0, valor: fmt(g.aprovados, "inteiro"), extra: pct(g.taxa), tom: "destaque" },
          ]} />
          {d.conversao.porVendedor.length > 0 && (
            <>
              <h3 className="pt-1 text-xs font-semibold tracking-wide text-texto-suave uppercase">Por vendedor</h3>
              <BarrasHorizontais rotulo="Conversão por vendedor" itens={d.conversao.porVendedor.map((v) => ({
                nome: `${v.nome} · ${v.tipo}`, fracao: v.taxa ?? 0, valor: pct(v.taxa), extra: `${v.aprovados}/${v.enviados}`, href: detalhe("PROPOSTAS", { pessoa: v.id }),
              }))} />
            </>
          )}
          {d.conversao.porOrigem.length > 0 && <p className="text-[13px] text-texto-suave">Por origem: {d.conversao.porOrigem.map((o) => `${ORIGEM[o.nome] ?? o.nome} ${pct(o.taxa)}`).join(" · ")}</p>}
        </Painel>
        <Painel id="receita-linha" titulo="Receita por linha de serviço" detalhe="Tamanho da barra: receita; ao lado, a margem">
          <BarrasHorizontais rotulo="Receita por linha" itens={r.porLinha.map((l) => ({
            nome: l.nome, fracao: l.receitaCentavos / maiorReceita, valor: formatarCentavos(l.receitaCentavos), extra: `margem ${pct(l.margem)}`,
            href: l.id ? detalhe("RECEITA", { linha: l.id }) : undefined, tom: l.margem != null && l.margem < 0 ? "perigo" : "primaria",
          }))} />
        </Painel>
      </div>

      <Painel id="linhas" titulo="Resultado por linha de serviço" detalhe="Margem com material, mão de obra e, rateados pela receita, frota e despesas gerais">
        <Tabela id="linhas" hrefs={r.porLinha.map((l) => (l.id ? detalhe("RECEITA", { linha: l.id }) : undefined))} cabecalho={["Linha", "Receita", "Margem", "Atendimentos", "Ticket médio", "Conversão"]}
          linhas={r.porLinha.map((l) => [l.nome, formatarCentavos(l.receitaCentavos), <Margem key="m" valor={l.margem} />, String(l.atendimentos), l.ticketMedioCentavos === null ? "—" : formatarCentavos(l.ticketMedioCentavos), pct(convLinha(l.nome))])} />
      </Painel>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Painel id="tecnicos" titulo="Produtividade por técnico" detalhe="Tempo em OS sobre o tempo de ponto">
          <BarrasHorizontais rotulo="Produtividade por técnico" itens={d.produtividade.porTecnico.map((t) => ({
            nome: t.nome, fracao: t.produtividade ?? 0, valor: pct(t.produtividade), extra: `${horas(t.emOsMin)} de ${horas(t.trabalhadoMin)}${t.extraMin ? ` · ${horas(t.extraMin)} extra` : ""}`,
            href: se("pessoas", `/pessoas/${t.id}`),
          }))} />
        </Painel>
        <Painel id="obras" titulo="Margem por obra">
          <Tabela id="obras" hrefs={d.margemPorObra.map((o) => se("projetos", `/projetos/${o.id}`))} cabecalho={["Obra", "Valor", "Custo", "Margem"]}
            linhas={d.margemPorObra.map((o) => [`#${o.numero} ${o.titulo}`, formatarCentavos(o.valorCentavos), formatarCentavos(o.custoCentavos), <Margem key="m" valor={o.margem} />])} />
        </Painel>
        <Painel id="origem" titulo="Origem dos clientes">
          <Tabela id="origem" hrefs={[...new Set([...d.origem.leadsPorCanal, ...d.origem.vendasPorCanal].map((x) => x.nome))].map(() => se("comercial", "/comercial/leads"))} cabecalho={["Canal", "Leads", "Vendas"]}
            linhas={[...new Set([...d.origem.leadsPorCanal, ...d.origem.vendasPorCanal].map((x) => x.nome))].map((n) => [
              ORIGEM[n] ?? n, String(d.origem.leadsPorCanal.find((x) => x.nome === n)?.quantidade ?? 0), String(d.origem.vendasPorCanal.find((x) => x.nome === n)?.quantidade ?? 0),
            ])} />
          {d.origem.leadsPorBairro.length > 0 && <p className="text-[13px] text-texto-suave">Bairros: {d.origem.leadsPorBairro.slice(0, 6).map((b) => `${b.nome} (${b.quantidade})`).join(" · ")}</p>}
        </Painel>
        <Painel id="orgaos" titulo="Dias parados em órgão externo">
          <Tabela id="orgaos" hrefs={d.orgaos.map(() => se("orgaos", "/orgaos"))} cabecalho={["Órgão", "Processos", "Aguardando o órgão", "Pendência interna"]}
            linhas={d.orgaos.map((o) => [ORGAO[o.orgao] ?? o.orgao, String(o.processos), `${o.diasOrgao} d`, `${o.diasNossos} d`])} />
        </Painel>
        <Painel id="frota" titulo="Custo por km por veículo" className="xl:col-span-2">
          <Tabela id="frota" hrefs={d.frota.veiculos.map((v) => se("frota", `/frota/${v.id}`))} cabecalho={["Veículo", "Km", "Custo", "Por km"]}
            linhas={d.frota.veiculos.map((v) => [`${v.modelo} ${v.placa}`, v.km.toLocaleString("pt-BR"), formatarCentavos(v.custoCentavos), centavosKm(v.custoPorKmCentavos)])} />
        </Painel>
      </div>
    </>
  );
  const periodos = PERIODOS.map((x) => ({ href: `/painel?p=${x.v}`, rotulo: x.r, atual: periodo.chave === x.v }));
  const rotuloPeriodo = PERIODOS.find((x) => x.v === periodo.chave)?.r ?? periodo.rotulo;

  const decidaHojeCartao = (
    <Painel id="decida" titulo="Decida hoje" detalhe="O que pede ação agora" className="order-3 lg:order-none">
      {pendencias.length === 0 ? <p className="text-sm text-texto-suave">Nada pendente agora.</p> : (
        <ul className="flex flex-col gap-1.5">
          {pendencias.map((x) => (
            <li key={x.destaque}>
              <Link prefetch={false} href={x.href} className="flex min-h-11 items-center gap-2 rounded-xl border border-borda px-3 py-2 text-sm hover:border-borda-forte hover:bg-fundo">
                <span className="flex-1"><b>{x.destaque}</b> {x.texto}</span>
                <ChevronRight aria-hidden="true" size={17} className="shrink-0 text-texto-suave" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );

  // Mesmos indicadores nos dois visuais; o moderno abre com a chegada média (como no plantão) e o anel do prazo.
  const kpiChegada = moderno
    ? <CartaoKpi key="chegada" href={detalhe("CHEGADA")} rotulo="Chegada média" icone={Clock} valor={d.plantao.atendidos ? d.plantao.mediaMin : null} formato="minutos" progresso={{ valor: d.plantao.dentroDoPrazo }}
        detalhe={d.plantao.atendidos ? `${pct(d.plantao.dentroDoPrazo)} dentro do prazo · ${d.plantao.atendidos} chamado(s)` : "Nenhum chamado atendido"}
        variacao={variacao(d.plantao.dentroDoPrazo, c?.plantao.dentroDoPrazo ?? null, { tipo: "taxa" })} contra={contra} />
    : <CartaoKpi key="chegada" href={detalhe("CHEGADA")} rotulo="Plantão no prazo" icone={Siren} valor={d.plantao.dentroDoPrazo} formato="taxa" progresso={{ valor: d.plantao.dentroDoPrazo }}
        detalhe={d.plantao.atendidos ? `Chegada média ${d.plantao.mediaMin} min · ${d.plantao.atendidos} chamado(s)` : "Nenhum chamado atendido"}
        variacao={variacao(d.plantao.dentroDoPrazo, c?.plantao.dentroDoPrazo ?? null, { tipo: "taxa" })} contra={contra} />;
  const kpisOperacao = [
    kpiChegada,
    <CartaoKpi key="visita" href={detalhe("RETRABALHO")} rotulo="Resolvido na 1ª visita" icone={BadgeCheck} valor={d.primeiraVisita.taxa} formato="taxa" progresso={{ valor: d.primeiraVisita.taxa }}
      detalhe={`Retrabalho ${pct(d.retrabalho.taxa)} · ${d.primeiraVisita.concluidas} OS`}
      variacao={variacao(d.primeiraVisita.taxa, c?.primeiraVisita ?? null, { tipo: "taxa" })} contra={contra} />,
    <CartaoKpi key="conversao" href={detalhe("PROPOSTAS")} rotulo={moderno ? "Conversão de orçamentos" : "Conversão de orçamento"} icone={Target} valor={g.taxa} formato="taxa" progresso={{ valor: g.taxa, tom: "destaque" }}
      detalhe={`${g.aprovados} de ${g.enviados} enviados`}
      variacao={variacao(g.taxa, c?.conversao ?? null, { tipo: "taxa" })} contra={contra} />,
    <CartaoKpi key="produtividade" href={se("pessoas", "/pessoas")} rotulo="Produtividade da equipe" icone={Gauge} valor={d.produtividade.taxa} formato="taxa" progresso={{ valor: d.produtividade.taxa }}
      detalhe="Tempo de ponto em OS (plantão à parte)" />,
    <CartaoKpi key="extras" href={se("pessoas", "/pessoas")} rotulo="Horas extras" icone={Clock} valor={horas(d.horasExtras.minutos)} tom={d.horasExtras.minutos > 0 ? "destaque" : undefined}
      detalhe={`${formatarCentavos(d.horasExtras.centavos)}${d.horasExtras.semCustoHora.length ? ` · sem custo-hora: ${d.horasExtras.semCustoHora.join(", ")}` : d.horasExtras.maior?.extraMin ? ` · mais: ${d.horasExtras.maior.nome}` : ""}`} />,
    <CartaoKpi key="seguranca" href={se("pessoas", "/pessoas/epi")} rotulo="Equipe em dia com segurança" icone={ShieldCheck} valor={`${d.seguranca.emDia} de ${d.seguranca.total}`}
      progresso={{ valor: d.seguranca.taxa, tom: d.seguranca.pendentes.length ? "destaque" : "primaria" }} tom={d.seguranca.pendentes.length ? "destaque" : undefined}
      detalhe={d.seguranca.pendentes.length ? `Pendente: ${d.seguranca.pendentes.map((p) => p.nome).slice(0, 3).join(", ")}` : "NR e EPI válidos"} />,
  ];
  const kpisRecursos = [
    <CartaoKpi key="laudos" href={se("laudos", "/laudos/vencimentos")} rotulo="Laudos de clientes vencendo" icone={FileCheck2} valor={laudos} formato="inteiro"
      detalhe={`30/60/90 dias: ${d.laudos.ate30}/${d.laudos.ate60}/${d.laudos.ate90} · ${formatarCentavos(d.laudos.valorEmRiscoCentavos)} em renovação`} />,
    <CartaoKpi key="orgao" href={se("orgaos", "/orgaos")} rotulo="Parado em órgão externo" icone={Landmark} valor={orgaoTop ? `${orgaoTop.diasOrgao} dias` : "—"}
      detalhe={orgaoTop ? `${ORGAO[orgaoTop.orgao] ?? orgaoTop.orgao} · pendência interna ${orgaoTop.diasNossos} d` : "Sem processos no período"} />,
    <CartaoKpi key="km" href={se("frota", "/frota")} rotulo="Custo por km da frota" icone={Truck} valor={centavosKm(d.frota.mediaPorKmCentavos)} detalhe="Combustível + manutenção ÷ km" />,
    <CartaoKpi key="caro" href={se("frota", caro ? `/frota/${caro.id}` : "/frota")} rotulo="Veículo com manutenção cara" icone={Car} valor={caro ? caro.modelo : "Nenhum"} tom={caro ? "destaque" : undefined}
      detalhe={caro ? `${caro.placa} · ${centavosKm(caro.custoPorKmCentavos)} (média ${centavosKm(d.frota.mediaPorKmCentavos)})` : "Todos perto da média"} />,
    <CartaoKpi key="canal" href={se("comercial", "/comercial/leads")} rotulo="Canal que mais traz cliente" icone={Megaphone} valor={canal ? ORIGEM[canal.nome] ?? canal.nome : "—"}
      detalhe={canal ? `${canal.quantidade} lead(s) no período` : "Sem leads no período"} />,
  ];

  // No moderno a margem já está no anel do cartão; aqui ficam resultado e custos.
  const resumoDl = moderno ? (
    <dl className="grid grid-cols-2 gap-x-3 border-t border-borda pt-4">
      <Mini rotulo="Resultado" valor={formatarCentavos(resultado)} />
      <Mini rotulo="Custos" valor={formatarCentavos(r.custoCentavos)} />
    </dl>
  ) : (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-4 border-t border-superficie/15 pt-4 sm:grid-cols-3">
      <Mini rotulo="Resultado" valor={formatarCentavos(resultado)} />
      <Mini rotulo="Custos" valor={formatarCentavos(r.custoCentavos)} />
      <Mini rotulo="Margem" valor={pct(r.margem)} className="col-span-2 sm:col-span-1">
        <BarraProgresso valor={r.margem == null ? null : r.margem / MARGEM_CHEIA} rotulo="Margem geral" sobreEscuro />
      </Mini>
    </dl>
  );

  if (moderno) {
    return (
      <>
        <header className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-[0.08em] text-primaria-texto/80 uppercase">Visão executiva</p>
              <h1 className="mt-1 text-[30px] leading-tight font-extrabold tracking-tight sm:text-[34px]">Desempenho</h1>
              <p className="mt-0.5 text-[15px] text-texto-suave">{periodo.rotulo}</p>
            </div>
            {exportar && (
              <Link prefetch={false} href={exportar} aria-label="Exportar planilha" title="Exportar planilha"
                className="vidro-flutuante inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[15px] font-semibold">
                <Download aria-hidden="true" size={19} strokeWidth={1.9} className="text-primaria-texto" />
                <span className="max-[359px]:sr-only">Exportar</span>
              </Link>
            )}
          </div>
          {abas}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <SeletorPeriodo atual={rotuloPeriodo} itens={periodos} />
            {contra && <p className="text-[14px] text-texto-suave sm:border-l sm:border-borda-forte sm:pl-4">Comparado com {contra}</p>}
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <CartaoReceita rotulo="Receita no período" icone={BarChart3} valor={r.receitaCentavos} formato="reais" href={detalhe("RECEITA")}
              apoio={`Margem geral ${pct(r.margem)}`} anel={{ valor: r.margem == null ? null : Math.max(0, r.margem), rotulo: "Margem geral", tom: r.margem != null && r.margem < 0 ? "perigo" : "primaria" }}
              variacao={variacao(r.receitaCentavos, c?.receitaCentavos ?? null, { tipo: "valor" })} contra={contra}>
              {resumoDl}
            </CartaoReceita>
          </div>
          {decidaHojeCartao}
          <section aria-labelledby="sec-operacao" className="order-2 flex flex-col gap-3 lg:order-none lg:col-span-3">
            <CabecalhoSecao id="sec-operacao" titulo="Performance operacional" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{kpisOperacao}</div>
          </section>
          <section aria-labelledby="sec-recursos" className="order-4 flex flex-col gap-3 lg:order-none lg:col-span-3">
            <CabecalhoSecao id="sec-recursos" titulo="Recursos e alertas" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{kpisRecursos}</div>
          </section>
        </div>
        {paineis}
      </>
    );
  }

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-texto-suave">{periodo.rotulo}{contra ? ` · comparado com ${contra}` : ""}</p>
            <h1 className="text-[24px] leading-tight font-extrabold sm:text-[28px]">Indicadores do período</h1>
          </div>
          {exportar && <BotaoIcone href={exportar} rotulo="Exportar planilha" icone={Download} />}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {abas}
          <Segmentado compacto rotulo="Período" itens={periodos} />
        </div>
      </header>

      {/* No celular: destaque, indicadores e depois "Decida hoje"; no computador o "Decida hoje" fica ao lado do destaque. */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CartaoDestaque rotulo="Receita no período" valor={r.receitaCentavos} formato="reais" href={detalhe("RECEITA")}
            variacao={variacao(r.receitaCentavos, c?.receitaCentavos ?? null, { tipo: "valor" })} contra={contra}>
            {resumoDl}
          </CartaoDestaque>
        </div>
        {decidaHojeCartao}
        <section aria-label="Indicadores de operação e vendas" className="order-2 grid grid-cols-2 gap-3 lg:order-none lg:col-span-3 lg:grid-cols-4">
          {kpisOperacao}
          {kpisRecursos}
        </section>
      </div>
      {paineis}
    </>
  );
}
