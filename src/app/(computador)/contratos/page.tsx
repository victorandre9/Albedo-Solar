import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { gerarOsDevidas, INTERVALOS, listarContratos, rotuloIntervalo } from "@/servicos/contratos";
import { buscarClientes } from "@/servicos/clientes";
import { listarLinhas } from "@/servicos/configuracao";
import { listarEquipe } from "@/servicos/usuarios";
import { gerarAgora, novoContrato } from "./acoes";

export const metadata: Metadata = { title: "Contratos" };

const FILTROS = [{ v: "", r: "Vigentes" }, { v: "SUSPENSO", r: "Suspensos" }, { v: "ENCERRADO", r: "Encerrados" }] as const;

export default async function Contratos({ searchParams }: PageProps<"/contratos">) {
  const ctx = await exigirModulo("contratos");
  const sp = await searchParams;
  const status = FILTROS.find((f) => f.v && f.v === sp.status)?.v;
  // Visitas programadas viram OS sozinhas quando alguém abre a tela (sem depender de agendador externo).
  await gerarOsDevidas(ctx, new Date(agoraMs()));
  const podeCriar = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO");
  const [lista, clientes, linhas, equipe] = await Promise.all([
    listarContratos(ctx, status ? { status } : {}),
    podeCriar ? buscarClientes(ctx, {}) : null, listarLinhas(ctx, { soAtivas: true }), listarEquipe(ctx),
  ]);
  const ativos = lista.filter((c) => c.status === "ATIVO");
  const linhasContrato = linhas.filter((l) => l.fluxos.includes("CONTRATO_RECORRENTE"));
  return (
    <>
      <CabecalhoPagina sobretitulo="Manutenção recorrente" titulo="Contratos" />
      <nav aria-label="Filtro" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <Link key={f.v} href={f.v ? `/contratos?status=${f.v}` : "/contratos"} aria-current={(status ?? "") === f.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${(status ?? "") === f.v ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{f.r}</Link>
        ))}
      </nav>
      {!status && (
        <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Indicador rotulo="Contratos ativos" valor={String(ativos.length)} detalhe="Gerando visitas programadas" />
          {podeCriar && <Indicador rotulo="Receita mensal recorrente" valor={formatarCentavos(ativos.reduce((s, c) => s + c.valorMensalCentavos, 0))} detalhe="Soma dos valores mensais" />}
          <Indicador rotulo="Suspensos" valor={String(lista.filter((c) => c.status === "SUSPENSO").length)} detalhe="Sem OS nem receita" tom={lista.some((c) => c.status === "SUSPENSO") ? "destaque" : undefined} />
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Contratos" idTitulo="lista" className="xl:col-span-3">
          {lista.length === 0 ? <p className="text-texto-suave">Nenhum contrato aqui.</p> : (
            <ul className="divide-y divide-borda">
              {lista.map((c) => (
                <li key={c.id}>
                  <Link href={`/contratos/${c.id}`} className="flex min-h-11 flex-col gap-1 py-3 hover:bg-fundo">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">nº {c.numero} {c.titulo}</span>
                      <span className="flex flex-wrap gap-1">
                        {c.status !== "ATIVO" && <Selo tom={c.status === "SUSPENSO" ? "destaque" : "neutro"}>{c.status === "SUSPENSO" ? "Suspenso" : "Encerrado"}</Selo>}
                        {podeCriar && <Selo tom="primaria">{formatarCentavos(c.valorMensalCentavos)}/mês</Selo>}
                      </span>
                    </span>
                    <span className="text-sm text-texto-suave">{c.cliente} · {rotuloIntervalo(c.intervaloMeses)}{c.status === "ATIVO" ? ` · próxima visita ${fmtData.format(c.proximaVisita)}` : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Formulario acao={gerarAgora} className="mt-3" rotulo="Gerar OS das visitas">
            <BotaoEnviar variante="contorno">Conferir visitas agora</BotaoEnviar>
          </Formulario>
        </Cartao>
        {podeCriar && clientes && (
          <Cartao titulo="Novo contrato" idTitulo="novo" className="xl:col-span-2">
            <Formulario acao={novoContrato} className="grid grid-cols-2 gap-3" rotulo="Novo contrato">
              <div className="col-span-2"><Campo rotulo="Nome do contrato" nome="titulo" placeholder="Manutenção mensal – Loja Centro" /></div>
              <div className="col-span-2"><Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
              <div className="col-span-2"><AreaTexto rotulo="O que se faz em cada visita" nome="escopo" rows={3} /></div>
              <Campo rotulo="Valor mensal (R$)" nome="valor" nomeErro="valorMensalCentavos" inputMode="decimal" />
              <Selecao rotulo="Visitas" nome="intervaloMeses" opcoes={INTERVALOS.map((i) => ({ valor: String(i.valor), rotulo: i.rotulo }))} />
              <Selecao rotulo="Linha" nome="linhaId" vazio="Sem linha" opcoes={(linhasContrato.length ? linhasContrato : linhas).map((l) => ({ valor: l.id, rotulo: l.nome }))} />
              <Selecao rotulo="Técnico" nome="tecnicoId" vazio="Definir na agenda" opcoes={equipe.filter((u) => u.perfis.includes("TECNICO")).map((u) => ({ valor: u.id, rotulo: u.nome }))} />
              <Campo rotulo="Início" nome="inicio" type="date" />
              <Campo rotulo="Primeira visita" nome="primeiraVisita" type="date" ajuda="Em branco: usa a data de início." />
              <Campo rotulo="Fim (opcional)" nome="fim" type="date" />
              <Campo rotulo="Duração da visita (min)" nome="duracaoVisitaMin" inputMode="numeric" defaultValue="120" />
              <div className="col-span-2"><BotaoEnviar>Criar contrato</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        )}
      </div>
    </>
  );
}
