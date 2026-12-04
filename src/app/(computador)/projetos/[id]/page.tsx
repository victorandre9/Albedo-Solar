import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterProjeto } from "@/servicos/projetos";
import { ORGAOS, STATUS_PROCESSO } from "@/servicos/orgaos";
import { listarEquipe } from "@/servicos/usuarios";
import { ErroDominio } from "@/servicos/erros";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { podeAcessarModulo } from "@/lib/permissoes";
import { acaoProjeto } from "../acoes";

export const metadata: Metadata = { title: "Obra" };

const STATUS = { ATIVO: "Em andamento", PAUSADO: "Pausada", CONCLUIDO: "Concluída", CANCELADO: "Cancelada" } as const;

export default async function Projeto({ params }: PageProps<"/projetos/[id]">) {
  const ctx = await exigirModulo("projetos");
  const { id } = await params;
  const [p, equipe] = await Promise.all([
    obterProjeto(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; }),
    listarEquipe(ctx),
  ]);
  const agora = agoraMs();
  const oculto = (acao: string) => <><input type="hidden" name="id" value={p.id} /><input type="hidden" name="acao" value={acao} /></>;
  const dias = (a: Date, b: Date) => Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
  const veOrgaos = podeAcessarModulo(ctx.perfis, "orgaos");
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Obra #{p.numero} · {p.linha?.nome} <Selo tom={p.status === "ATIVO" ? "primaria" : "neutro"}>{STATUS[p.status]}</Selo></>}
        titulo={p.titulo}
        acoes={<><BotaoLink href={`/ordens-de-servico/nova?projetoId=${p.id}`}>Agendar OS da obra</BotaoLink><BotaoLink href="/projetos" variante="contorno">Voltar</BotaoLink></>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Etapas" idTitulo="etapas" className="xl:col-span-3">
          <ol className="flex flex-col gap-2">
            {p.etapas.map((e) => {
              const atual = p.atual?.id === e.id;
              return (
                <li key={e.id} className={`rounded-xl border px-3 py-2 ${atual ? "border-2 border-primaria" : "border-borda"}`}>
                  <p className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{e.ordem + 1}. {e.nome}</span>
                    {e.concluidaEm ? <Selo tom="primaria">Feita em {fmtData.format(e.concluidaEm)}{e.iniciadaEm && ` · ${dias(e.iniciadaEm, e.concluidaEm)} d`}</Selo>
                      : atual && e.iniciadaEm ? <Selo tom="destaque">Há {dias(e.iniciadaEm, new Date(agora))} dias</Selo> : null}
                  </p>
                  {e.observacao && <p className="text-sm text-texto-suave">{e.observacao}</p>}
                  {atual && p.status === "ATIVO" && (
                    <Formulario acao={acaoProjeto} className="mt-2 flex flex-wrap items-end gap-2" rotulo="Concluir etapa">
                      {oculto("avancar")}
                      <div className="min-w-56 flex-1"><Campo rotulo="Observação" nome="observacao" /></div>
                      <BotaoEnviar>Concluir etapa</BotaoEnviar>
                    </Formulario>
                  )}
                </li>
              );
            })}
          </ol>
        </Cartao>
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Cartao titulo="Dados" idTitulo="dados">
            <dl className="mb-3 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-texto-suave">Cliente</dt><dd>{p.cliente ? <Link className="underline" href={`/clientes/${p.cliente.id}`}>{p.cliente.nome}</Link> : "—"}</dd>
              <dt className="text-texto-suave">Valor</dt><dd className="numeros">{formatarCentavos(p.valorCentavos)}</dd>
              <dt className="text-texto-suave">Responsável</dt><dd>{p.responsavel ?? "—"}</dd>
              <dt className="text-texto-suave">Entrega prevista</dt><dd>{p.previsaoEntrega ? fmtData.format(p.previsaoEntrega) : "—"}</dd>
            </dl>
            {(p.status === "ATIVO" || p.status === "PAUSADO") && (
              <>
                <Formulario acao={acaoProjeto} className="grid grid-cols-2 gap-3" rotulo="Responsável e previsão">
                  {oculto("responsavel")}
                  <Selecao rotulo="Responsável" nome="responsavelId" vazio="Ninguém" opcoes={equipe.map((u) => ({ valor: u.id, rotulo: u.nome }))} defaultValue={p.responsavelId ?? ""} />
                  <Campo rotulo="Entrega prevista" nome="previsaoEntrega" type="date" defaultValue={p.previsaoEntrega ? hojeIso(p.previsaoEntrega) : ""} />
                  <div><BotaoEnviar variante="contorno">Salvar</BotaoEnviar></div>
                </Formulario>
                <Formulario acao={acaoProjeto} className="mt-3 flex flex-wrap items-end gap-2" rotulo="Situação da obra">
                  {oculto("status")}
                  <div className="min-w-40 flex-1"><Selecao rotulo="Situação" nome="status" opcoes={[{ valor: "ATIVO", rotulo: "Em andamento" }, { valor: "PAUSADO", rotulo: "Pausada" }, { valor: "CANCELADO", rotulo: "Cancelada" }]} defaultValue={p.status} /></div>
                  <BotaoEnviar variante="contorno">Mudar</BotaoEnviar>
                </Formulario>
              </>
            )}
          </Cartao>
          <Cartao titulo="Concessionária e órgãos" idTitulo="processos">
            <ul className="mb-3 divide-y divide-borda text-sm">
              {p.processos.map((pr) => (
                <li key={pr.id} className="py-2">
                  {veOrgaos ? <Link className="font-semibold underline" href={`/orgaos/${pr.id}`}>{pr.orgao} · {pr.tipo}</Link> : <span className="font-semibold">{pr.orgao} · {pr.tipo}</span>}
                  <span className="block text-texto-suave">{STATUS_PROCESSO[pr.status]}{pr.protocolo && ` · protocolo ${pr.protocolo}`}</span>
                </li>
              ))}
              {p.processos.length === 0 && <li className="text-texto-suave">Nenhum processo.</li>}
            </ul>
            {veOrgaos && (
              <Formulario acao={acaoProjeto} className="grid grid-cols-2 gap-3" rotulo="Abrir processo">
                {oculto("processo")}
                <Selecao rotulo="Órgão" nome="orgao" opcoes={ORGAOS.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))} />
                <Campo rotulo="Pedido" nome="tipo" placeholder="Microgeração" />
                <Campo rotulo="Protocolo" nome="protocolo" />
                <div className="flex items-end"><BotaoEnviar variante="contorno">Abrir processo</BotaoEnviar></div>
              </Formulario>
            )}
          </Cartao>
          <Cartao titulo="Ordens de serviço da obra" idTitulo="os">
            <ul className="divide-y divide-borda text-sm">
              {p.ordens.map((o) => (
                <li key={o.id}><Link href={`/ordens-de-servico/${o.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2"><span>OS #{o.numero} · {o.titulo}</span><span className="text-texto-suave">{o.agendadaPara ? fmtData.format(o.agendadaPara) : ""}</span></Link></li>
              ))}
              {p.ordens.length === 0 && <li className="text-texto-suave">Nenhuma OS cadastrada. Use “Agendar OS da obra”.</li>}
            </ul>
          </Cartao>
        </div>
      </div>
    </>
  );
}
