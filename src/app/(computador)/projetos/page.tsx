import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { listarProjetos } from "@/servicos/projetos";
import { buscarClientes } from "@/servicos/clientes";
import { listarLinhas } from "@/servicos/configuracao";
import { listarEquipe } from "@/servicos/usuarios";
import { formatarCentavos } from "@/lib/dinheiro";
import { agoraMs } from "@/lib/tempo";
import { novoProjeto } from "./acoes";
import { diasDoPrazo } from "@/servicos/configuracao";

export const metadata: Metadata = { title: "Projetos e obras" };

const FILTROS = [{ v: "", r: "Em andamento" }, { v: "CONCLUIDO", r: "Concluídas" }, { v: "CANCELADO", r: "Canceladas" }] as const;

export default async function Projetos({ searchParams }: PageProps<"/projetos">) {
  const ctx = await exigirModulo("projetos");
  const sp = await searchParams;
  const status = FILTROS.find((f) => f.v && f.v === sp.status)?.v;
  const [lista, clientes, linhas, equipe, diasParado] = await Promise.all([
    listarProjetos(ctx, status ? { status } : {}, new Date(agoraMs())),
    buscarClientes(ctx, {}), listarLinhas(ctx, { soAtivas: true }), listarEquipe(ctx), diasDoPrazo(ctx.empresaId, "projeto.parado"),
  ]);
  const linhasProjeto = linhas.filter((l) => l.fluxos.includes("PROJETO"));
  const paradas = lista.filter((p) => p.parada).length;
  return (
    <>
      <CabecalhoPagina sobretitulo="Obras em etapas" titulo="Projetos e obras" />
      <nav aria-label="Filtro" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link key={f.v} href={f.v ? `/projetos?status=${f.v}` : "/projetos"} aria-current={(status ?? "") === f.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${(status ?? "") === f.v ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{f.r}</Link>
        ))}
      </nav>
      {!status && (
        <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Indicador rotulo="Obras em andamento" valor={String(lista.length)} detalhe={formatarCentavos(lista.reduce((s, p) => s + p.valorCentavos, 0))} />
          <Indicador rotulo={`Paradas há mais de ${diasParado} dias`} valor={String(paradas)} detalhe="Na mesma etapa" tom={paradas ? "destaque" : undefined} />
          <Indicador rotulo="Com processo em órgão" valor={String(lista.filter((p) => p.processosAbertos).length)} detalhe="CEMIG, prefeitura, bombeiros…" />
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Obras" idTitulo="obras" className="xl:col-span-3">
          {lista.length === 0 ? <p className="text-texto-suave">Nenhuma obra cadastrada. Orçamentos aprovados de solar, padrão de entrada ou projeto geram a obra automaticamente.</p> : (
            <ul className="divide-y divide-borda">
              {lista.map((p) => (
                <li key={p.id}>
                  <Link href={`/projetos/${p.id}`} className="flex min-h-11 flex-col gap-1.5 py-3 hover:bg-fundo">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">#{p.numero} {p.titulo}</span>
                      <span className="flex flex-wrap gap-1">
                        {p.status === "PAUSADO" && <Selo>Pausada</Selo>}
                        {p.processosAbertos > 0 && <Selo tom="secundaria">{p.processosAbertos} em órgão</Selo>}
                        {p.parada && <Selo tom="destaque">{p.diasNaEtapa} dias parada</Selo>}
                      </span>
                    </span>
                    <span className="text-sm text-texto-suave">{p.cliente} · {p.linha} · {p.etapaAtual}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-fundo" role="progressbar" aria-label="Progresso" aria-valuenow={Math.round(p.progresso * 100)} aria-valuemin={0} aria-valuemax={100}>
                      <span className="fundo-marca block h-full" style={{ width: `${Math.round(p.progresso * 100)}%` }} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Nova obra" idTitulo="nova" className="xl:col-span-2">
          <Formulario acao={novoProjeto} className="grid grid-cols-2 gap-3" rotulo="Nova obra">
            <div className="col-span-2"><Campo rotulo="Nome da obra" nome="titulo" placeholder="Solar 5 kWp – Rua X" /></div>
            <div className="col-span-2"><Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
            <Selecao rotulo="Linha" nome="linhaId" opcoes={(linhasProjeto.length ? linhasProjeto : linhas).map((l) => ({ valor: l.id, rotulo: l.nome }))} />
            <Campo rotulo="Valor (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" />
            <Selecao rotulo="Responsável" nome="responsavelId" vazio="Definir depois" opcoes={equipe.map((u) => ({ valor: u.id, rotulo: u.nome }))} />
            <Campo rotulo="Previsão de entrega" nome="previsaoEntrega" type="date" />
            <div><BotaoEnviar>Criar obra</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
