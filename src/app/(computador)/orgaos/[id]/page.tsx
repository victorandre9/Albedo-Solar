import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterProcesso, ORGAOS, STATUS_PROCESSO } from "@/servicos/orgaos";
import { ErroDominio } from "@/servicos/erros";
import { fmtData, fmtHora } from "@/lib/datas";
import { mudarProcesso } from "../acoes";

export const metadata: Metadata = { title: "Processo" };

export default async function Processo({ params }: PageProps<"/orgaos/[id]">) {
  const ctx = await exigirModulo("orgaos");
  const { id } = await params;
  const p = await obterProcesso(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; });
  const aberto = ["ABERTO", "EM_ANALISE", "EXIGENCIA"].includes(p.status);
  return (
    <>
      <CabecalhoPagina sobretitulo={<>{ORGAOS.find((o) => o.valor === p.orgao)?.rotulo} · {p.cliente?.nome} <Selo tom={aberto ? "destaque" : "neutro"}>{STATUS_PROCESSO[p.status]}</Selo></>} titulo={p.tipo} acoes={<BotaoLink href="/orgaos" variante="contorno">Voltar</BotaoLink>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Dados" idTitulo="dados">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-texto-suave">Protocolo</dt><dd>{p.protocolo ?? "—"}</dd>
            <dt className="text-texto-suave">Aberto em</dt><dd>{fmtData.format(p.abertoEm)}</dd>
            <dt className="text-texto-suave">Resposta esperada até</dt><dd>{p.prazoResposta ? fmtData.format(p.prazoResposta) : "—"}</dd>
            <dt className="text-texto-suave">Parecer válido até</dt><dd>{p.parecerValidoAte ? fmtData.format(p.parecerValidoAte) : "—"}</dd>
            {p.projeto && <><dt className="text-texto-suave">Obra</dt><dd><Link className="underline" href={`/projetos/${p.projeto.id}`}>#{p.projeto.numero} {p.projeto.titulo}</Link></dd></>}
          </dl>
        </Cartao>
        <Cartao titulo="Histórico" idTitulo="historico">
          <ol className="divide-y divide-borda text-sm">
            {p.eventos.map((e) => (
              <li key={e.id} className="py-2">
                <p className="flex flex-wrap justify-between gap-2"><strong>{STATUS_PROCESSO[e.status]}</strong><span className="text-texto-suave">{fmtData.format(e.em)} {fmtHora.format(e.em)} · {p.nomes[e.usuarioId]}</span></p>
                <p>{e.detalhe}</p>
              </li>
            ))}
          </ol>
        </Cartao>
        {aberto && (
          <Cartao titulo="Atualizar" idTitulo="atualizar" className="xl:col-span-2">
            <Formulario acao={mudarProcesso} className="grid grid-cols-2 gap-3 lg:grid-cols-4" rotulo="Atualizar processo">
              <input type="hidden" name="id" value={p.id} />
              <Selecao rotulo="Situação" nome="status" opcoes={Object.entries(STATUS_PROCESSO).map(([valor, rotulo]) => ({ valor, rotulo }))} defaultValue={p.status} />
              <div className="lg:col-span-2"><Campo rotulo="O que aconteceu" nome="detalhe" /></div>
              <Campo rotulo="Protocolo" nome="protocolo" defaultValue={p.protocolo ?? ""} />
              <Campo rotulo="Parecer válido até" nome="parecerValidoAte" type="date" />
              <div className="flex items-end"><BotaoEnviar>Registrar</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        )}
      </div>
    </>
  );
}
