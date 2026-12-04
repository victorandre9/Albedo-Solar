import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterOS } from "@/servicos/ordens";
import { listarEquipe } from "@/servicos/usuarios";
import { ErroDominio } from "@/servicos/erros";
import { temPerfil } from "@/lib/permissoes";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { enderecoTexto } from "@/lib/rota";
import { agoraMs } from "@/lib/tempo";
import { STATUS_OS, TIPO_OS } from "@/lib/rotulos-os";
import { acaoOS } from "../acoes";

export const metadata: Metadata = { title: "Ordem de serviço" };

export default async function OS({ params }: PageProps<"/ordens-de-servico/[id]">) {
  const ctx = await exigirModulo("ordens-de-servico");
  const { id } = await params;
  const os = await obterOS(ctx, id).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  const equipe = await listarEquipe(ctx);
  const tecnicos = equipe.filter((u) => u.perfis.includes("TECNICO")).map((u) => ({ valor: u.id, rotulo: u.nome }));
  const agora = agoraMs();
  const veValores = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO");
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>OS #{os.numero} · {TIPO_OS[os.tipo]} <Selo tom={STATUS_OS[os.status][1]}>{STATUS_OS[os.status][0]}</Selo></>}
        titulo={os.titulo}
        acoes={<BotaoLink href="/ordens-de-servico" variante="contorno">Agenda</BotaoLink>}
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-3">
          <Cartao titulo="Dados" idTitulo="dados">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-texto-suave">Cliente</dt><dd>{os.cliente && <Link className="underline" href={`/clientes/${os.cliente.id}`}>{os.cliente.nome}</Link>}</dd>
              {os.imovel && <><dt className="text-texto-suave">Endereço</dt><dd>{enderecoTexto(os.imovel)}</dd></>}
              <dt className="text-texto-suave">Técnico</dt><dd>{os.tecnico ?? "—"}</dd>
              {os.agendadaPara && <><dt className="text-texto-suave">Agendada</dt><dd>{fmtData.format(os.agendadaPara)} {fmtHora.format(os.agendadaPara)} · {os.duracaoMin} min</dd></>}
              {os.concluidaEm && <><dt className="text-texto-suave">Concluída</dt><dd>{fmtData.format(os.concluidaEm)} {fmtHora.format(os.concluidaEm)}</dd></>}
              {os.garantiaAte && <><dt className="text-texto-suave">Garantia até</dt><dd>{fmtData.format(os.garantiaAte)} {os.garantiaAte.getTime() < agora && <Selo>Vencida</Selo>}</dd></>}
              {os.osOrigemId && <><dt className="text-texto-suave">Retorno de</dt><dd><Link className="underline" href={`/ordens-de-servico/${os.osOrigemId}`}>OS original</Link></dd></>}
              {os.chamadoId && <><dt className="text-texto-suave">Plantão</dt><dd><Link className="underline" href={`/atendimento/${os.chamadoId}`}>Ver chamado</Link></dd></>}
              {os.orcamentoId && <><dt className="text-texto-suave">Venda</dt><dd><Link className="underline" href={`/comercial/orcamentos/${os.orcamentoId}`}>Ver orçamento</Link></dd></>}
            </dl>
            {os.descricao && <p className="mt-3 text-sm whitespace-pre-line">{os.descricao}</p>}
            {os.relatorio && <><h3 className="mt-4 font-bold">Relatório do técnico</h3><p className="text-sm whitespace-pre-line">{os.relatorio}</p></>}
          </Cartao>
          <Cartao titulo="Serviços e materiais" idTitulo="itens">
            {os.itens.length === 0 ? <p className="text-sm text-texto-suave">Nenhum item.</p> : (
              <ul className="divide-y divide-borda text-sm">
                {os.itens.map((i) => (
                  <li key={i.id} className="flex justify-between gap-2 py-1.5"><span>{i.quantidade.toLocaleString("pt-BR")} × {i.descricao}</span>{veValores && <span className="numeros">{formatarCentavos(Math.round(i.quantidade * i.precoUnitCentavos))}</span>}</li>
                ))}
              </ul>
            )}
            {veValores && os.itens.length > 0 && <p className="numeros mt-2 text-right text-sm">Total {formatarCentavos(os.totais.totalCentavos)} · custo {formatarCentavos(os.totais.custoCentavos)}</p>}
          </Cartao>
          <Cartao titulo={`Fotos (${os.fotos.length})`} idTitulo="fotos">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {os.fotos.map((f) => (
                <a key={f.id} href={`/api/arquivos/${f.arquivoId}`} target="_blank" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/arquivos/${f.arquivoId}`} alt={`Foto ${f.momento.toLowerCase()} da OS ${os.numero}`} className="aspect-square w-full rounded-lg object-cover" loading="lazy" />
                  <span className="text-xs text-texto-suave">{f.momento === "ANTES" ? "Antes" : f.momento === "DEPOIS" ? "Depois" : "Outra"}</span>
                </a>
              ))}
            </div>
            {os.assinaturaId && (
              <div className="mt-4">
                <h3 className="font-bold">Assinatura</h3>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/arquivos/${os.assinaturaId}`} alt={`Assinatura de ${os.assinadoPorNome}`} className="mt-1 h-24 rounded-lg border border-borda bg-white" />
                <p className="text-sm">{os.assinadoPorNome}</p>
              </div>
            )}
          </Cartao>
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          {os.status === "AGENDADA" && (
            <Cartao titulo="Reagendar" idTitulo="reag">
              <Formulario acao={acaoOS} className="grid grid-cols-2 gap-3" rotulo="Reagendar OS">
                <input type="hidden" name="id" value={os.id} /><input type="hidden" name="acao" value="reagendar" />
                <div className="col-span-2"><Selecao rotulo="Técnico" nome="tecnicoId" vazio="Sem técnico" opcoes={tecnicos} defaultValue={os.tecnicoId ?? ""} /></div>
                <Campo rotulo="Dia" nome="dia" type="date" defaultValue={os.agendadaPara ? hojeIso(os.agendadaPara) : hojeIso(new Date(agora))} />
                <Campo rotulo="Hora" nome="hora" type="time" defaultValue={os.agendadaPara ? fmtHora.format(os.agendadaPara) : "08:00"} />
                <div><BotaoEnviar variante="contorno">Salvar</BotaoEnviar></div>
              </Formulario>
            </Cartao>
          )}
          {os.status === "CONCLUIDA" && (
            <Cartao titulo="Cliente reclamou? Abrir retorno" idTitulo="retorno">
              <Formulario acao={acaoOS} className="grid grid-cols-2 gap-3" rotulo="Abrir retorno">
                <input type="hidden" name="id" value={os.id} /><input type="hidden" name="acao" value="retorno" />
                <div className="col-span-2"><AreaTexto rotulo="O que aconteceu" nome="motivo" idCampo="ret-motivo" rows={2} /></div>
                <Campo rotulo="Dia" nome="dia" idCampo="ret-dia" type="date" defaultValue={hojeIso(new Date(agora))} />
                <Campo rotulo="Hora" nome="hora" idCampo="ret-hora" type="time" defaultValue="08:00" />
                <div><BotaoEnviar>Abrir retorno</BotaoEnviar></div>
              </Formulario>
              <p className="mt-2 text-xs text-texto-suave">{os.garantiaAte && os.garantiaAte.getTime() >= agora ? "Dentro da garantia." : "Fora da garantia."} Retornos contam como retrabalho.</p>
            </Cartao>
          )}
          {(os.status === "AGENDADA" || os.status === "EM_EXECUCAO") && (
            <Cartao titulo="Cancelar OS" idTitulo="cancelar">
              <Formulario acao={acaoOS} className="flex flex-wrap items-end gap-2" rotulo="Cancelar OS">
                <input type="hidden" name="id" value={os.id} /><input type="hidden" name="acao" value="cancelar" />
                <div className="min-w-48 flex-1"><Campo rotulo="Motivo" nome="motivo" idCampo="canc-motivo" nomeErro="_" /></div>
                <BotaoEnviar variante="perigo">Cancelar</BotaoEnviar>
              </Formulario>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
