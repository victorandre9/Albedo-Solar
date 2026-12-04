import type { Metadata } from "next";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { buscarClientes } from "@/servicos/clientes";
import { listarEquipe } from "@/servicos/usuarios";
import { listarLinhas } from "@/servicos/configuracao";
import { dbDaEmpresa } from "@/lib/db";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { enderecoTexto } from "@/lib/rota";
import { opcoes } from "@/lib/rotulos-dominio";
import { TIPO_OS } from "@/lib/rotulos-os";
import { novaOS } from "../acoes";

export const metadata: Metadata = { title: "Nova OS" };

export default async function NovaOS({ searchParams }: PageProps<"/ordens-de-servico/nova">) {
  const ctx = await exigirModulo("ordens-de-servico");
  const sp = await searchParams;
  const clienteId = typeof sp.clienteId === "string" ? sp.clienteId : "";
  const orcamentoId = typeof sp.orcamentoId === "string" ? sp.orcamentoId : "";
  const projetoId = typeof sp.projetoId === "string" ? sp.projetoId : "";
  const db = dbDaEmpresa(ctx.empresaId);
  const [clientes, equipe, linhas, orc, imoveis] = await Promise.all([
    buscarClientes(ctx, {}),
    listarEquipe(ctx),
    listarLinhas(ctx, { soAtivas: true }),
    orcamentoId ? db.orcamento.findFirst({ where: { id: orcamentoId, status: "APROVADO" }, select: { id: true, numero: true, titulo: true, clienteId: true, imovelId: true, linhaId: true } }) : null,
    clienteId ? db.imovel.findMany({ where: { clienteId } }) : [],
  ]);
  const proj = projetoId ? await db.projeto.findFirst({ where: { id: projetoId }, select: { id: true, numero: true, titulo: true, clienteId: true, imovelId: true, linhaId: true } }) : null;
  const tecnicos = equipe.filter((u) => u.perfis.includes("TECNICO")).map((u) => ({ valor: u.id, rotulo: u.nome }));
  const cli = orc?.clienteId ?? proj?.clienteId ?? clienteId;
  return (
    <>
      <CabecalhoPagina sobretitulo={orc ? `Da venda #${orc.numero}` : proj ? `Da obra #${proj.numero}` : "Ordens de serviço"} titulo="Nova OS" acoes={<BotaoLink href="/ordens-de-servico" variante="contorno">Cancelar</BotaoLink>} />
      <Cartao>
        <Formulario acao={novaOS} className="grid grid-cols-1 gap-3 sm:grid-cols-6" rotulo="Nova OS">
          {orc && <input type="hidden" name="orcamentoId" value={orc.id} />}
          {proj && <input type="hidden" name="projetoId" value={proj.id} />}
          <div className="sm:col-span-2"><Selecao rotulo="Tipo" nome="tipo" opcoes={opcoes(TIPO_OS).filter((o) => o.valor !== "RETORNO_GARANTIA" && o.valor !== "ATENDIMENTO")} defaultValue={orc ? "INSTALACAO" : "MANUTENCAO"} /></div>
          <div className="sm:col-span-4"><Campo rotulo="Título" nome="titulo" defaultValue={orc ? orc.titulo : proj ? proj.titulo : ""} /></div>
          <div className="sm:col-span-3"><Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} defaultValue={cli} /></div>
          <div className="sm:col-span-3">{imoveis.length > 0 ? <Selecao rotulo="Imóvel" nome="imovelId" opcoes={imoveis.map((i) => ({ valor: i.id, rotulo: enderecoTexto(i) }))} defaultValue={orc?.imovelId ?? undefined} /> : <p className="pt-7 text-sm text-texto-suave">Será usado o primeiro imóvel do cliente.</p>}</div>
          <div className="sm:col-span-2"><Selecao rotulo="Linha" nome="linhaId" vazio="—" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} defaultValue={orc?.linhaId ?? proj?.linhaId ?? undefined} /></div>
          <div className="sm:col-span-2"><Selecao rotulo="Técnico" nome="tecnicoId" vazio="Definir depois" opcoes={tecnicos} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Duração (min)" nome="duracaoMin" type="number" defaultValue={60} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Dia" nome="dia" type="date" defaultValue={hojeIso(new Date(agoraMs()))} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Hora" nome="hora" type="time" defaultValue="08:00" /></div>
          <div className="sm:col-span-6"><AreaTexto rotulo="O que fazer" nome="descricao" /></div>
          <div><BotaoEnviar>Criar OS</BotaoEnviar></div>
        </Formulario>
      </Cartao>
    </>
  );
}
