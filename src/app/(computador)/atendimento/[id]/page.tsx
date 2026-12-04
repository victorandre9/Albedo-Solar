import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Phone } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Cronometro } from "@/components/ui/Cronometro";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterChamado, plantonistas } from "@/servicos/chamados";
import { ErroDominio } from "@/servicos/erros";
import { ROTULO_STATUS_CHAMADO, ROTULO_URGENCIA, PERGUNTAS_TRIAGEM, TOM_URGENCIA, type RespostasTriagem } from "@/lib/plantao";
import { formatarTelefone } from "@/lib/telefone";
import { fmtHora } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { acaoChamado } from "../acoes";

export const metadata: Metadata = { title: "Chamado" };

export default async function Chamado({ params }: PageProps<"/atendimento/[id]">) {
  const ctx = await exigirModulo("atendimento");
  const { id } = await params;
  const c = await obterChamado(ctx, id).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  const agora = agoraMs();
  const aberto = c.status === "ABERTO" || c.status === "DESPACHADO";
  const tecnicos = aberto ? await plantonistas(ctx, c.id, new Date(agora)) : [];
  const respostas = (c.triagem ?? {}) as RespostasTriagem;
  const linha = [
    ["Aberto", c.abertoEm], ["Despachado", c.despachadoEm], ["A caminho", c.aCaminhoEm], ["Chegou", c.chegadaEm], ["Resolvido", c.resolvidoEm], ["Cancelado", c.canceladoEm],
  ].filter((x): x is [string, Date] => Boolean(x[1]));
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Chamado #{c.numero} <Selo tom={TOM_URGENCIA[c.urgencia]}>{ROTULO_URGENCIA[c.urgencia]}</Selo> <Selo>{ROTULO_STATUS_CHAMADO[c.status]}</Selo></>}
        titulo={c.sintoma}
        acoes={<><BotaoLink href={`tel:${c.telefone}`} variante="contorno"><Phone aria-hidden="true" size={18} /> Ligar</BotaoLink><BotaoLink href="/atendimento" variante="contorno">Fila</BotaoLink></>}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Cartao titulo="Atendimento" idTitulo="dados">
          {!["RESOLVIDO", "CANCELADO", "NO_LOCAL"].includes(c.status) && (
            <p className="mb-3 text-sm">Promessa de chegada: <Cronometro segundosRestantes={Math.round((c.prazoChegada.getTime() - agora) / 1000)} className="text-lg" /></p>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-texto-suave">Contato</dt><dd>{c.nomeContato} · {formatarTelefone(c.telefone)}</dd>
            <dt className="text-texto-suave">Endereço</dt><dd>{c.endereco}</dd>
            {c.clienteId && <><dt className="text-texto-suave">Cliente</dt><dd><Link className="underline" href={`/clientes/${c.clienteId}`}>Ver ficha</Link></dd></>}
            <dt className="text-texto-suave">Atendente</dt><dd>{c.atendente}</dd>
            {c.tecnico && <><dt className="text-texto-suave">Técnico</dt><dd>{c.tecnico}</dd></>}
            {c.solucao && <><dt className="text-texto-suave">Solução</dt><dd>{c.solucao}</dd></>}
            {c.motivoCancelamento && <><dt className="text-texto-suave">Cancelado</dt><dd>{c.motivoCancelamento}</dd></>}
          </dl>
          <h3 className="mt-4 mb-1 font-bold">Triagem</h3>
          <ul className="text-sm">{PERGUNTAS_TRIAGEM.filter((p) => respostas[p.chave]).map((p) => <li key={p.chave}>✔ {p.texto}</li>)}</ul>
          <h3 className="mt-4 mb-1 font-bold">Linha do tempo</h3>
          <ol className="text-sm">{linha.map(([r, d]) => <li key={r} className="numeros">{fmtHora.format(d)} · {r}</li>)}</ol>
        </Cartao>
        <div className="flex flex-col gap-4">
          {aberto && (
            <Cartao titulo="Despachar" idTitulo="despacho">
              <p className="mb-2 text-sm text-texto-suave">Ordem: técnicos de plantão, depois os disponíveis mais próximos (pela última posição registrada no app).</p>
              <ul className="flex flex-col gap-2">
                {tecnicos.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borda p-3">
                    <span className="min-w-0">
                      <span className="block font-semibold">{t.nome} {t.deEscala && <Selo tom="primaria">De plantão</Selo>} {t.ocupado && <Selo tom="destaque">Em chamado #{t.chamadoAtual}</Selo>} {t.semTreinamento.length > 0 && <Selo tom="perigo">Sem {t.semTreinamento.join(", ")}</Selo>}</span>
                      <span className="block text-xs text-texto-suave">{t.distanciaKm != null ? `${t.distanciaKm.toLocaleString("pt-BR")} km em linha reta` : "Sem posição recente"}{t.posicaoEm ? ` · posição às ${fmtHora.format(t.posicaoEm)}` : ""}</span>
                    </span>
                    <Formulario acao={acaoChamado}>
                      <input type="hidden" name="id" value={c.id} /><input type="hidden" name="acao" value="despachar" /><input type="hidden" name="tecnicoId" value={t.id} />
                      <BotaoEnviar variante={c.tecnicoId === t.id ? "contorno" : "acao"} className="text-sm">{c.tecnicoId === t.id ? "Reenviar" : "Despachar"}<span className="sr-only"> para {t.nome}</span></BotaoEnviar>
                    </Formulario>
                  </li>
                ))}
                {tecnicos.length === 0 && <li className="text-sm">Nenhum técnico cadastrado.</li>}
              </ul>
            </Cartao>
          )}
          {!["RESOLVIDO", "CANCELADO"].includes(c.status) && (
            <Cartao titulo="Cancelar chamado" idTitulo="cancelar">
              <Formulario acao={acaoChamado} className="flex flex-wrap items-end gap-2" rotulo="Cancelar chamado">
                <input type="hidden" name="id" value={c.id} /><input type="hidden" name="acao" value="cancelar" />
                <div className="min-w-56 flex-1"><Campo rotulo="Motivo" nome="motivo" nomeErro="_" /></div>
                <BotaoEnviar variante="perigo">Cancelar</BotaoEnviar>
              </Formulario>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
