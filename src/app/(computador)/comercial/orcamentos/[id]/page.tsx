import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterOrcamento } from "@/servicos/orcamentos";
import { ErroDominio } from "@/servicos/erros";
import { formatarCentavos } from "@/lib/dinheiro";
import { linkWhatsapp } from "@/lib/telefone";
import { STATUS_ORC } from "@/lib/rotulos-dominio";
import { temPerfil } from "@/lib/permissoes";
import { acaoOrcamento } from "../acoes";
import { marcoVenda } from "../../metas/acoes";
import { formatarKwp } from "@/lib/formato";

export const metadata: Metadata = { title: "Orçamento" };

const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function Orcamento({ params }: PageProps<"/comercial/orcamentos/[id]">) {
  const ctx = await exigirModulo("comercial");
  const { id } = await params;
  const o = await obterOrcamento(ctx, id).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  const h = await headers();
  // URL base fixa (APP_URL) quando configurada; senão, a do próprio acesso.
  const base = process.env.APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const veMargem = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO");
  const link = `${base}/proposta/${o.tokenPublico}`;
  const zap = linkWhatsapp(o.cliente.whatsapp);
  const msg = encodeURIComponent(`Olá! Segue a proposta #${o.numero} (${o.titulo}). Para consultar as opções e aprovar, acesse: ${link}`);
  const aberto = o.status === "ENVIADO" || o.status === "RASCUNHO";
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Orçamento #{o.numero} · <Link className="underline" href={`/clientes/${o.cliente.id}`}>{o.cliente.nome}</Link> <Selo tom={STATUS_ORC[o.status][1]}>{STATUS_ORC[o.status][0]}</Selo></>}
        titulo={o.titulo}
        acoes={<BotaoLink href="/comercial/orcamentos" variante="contorno">Voltar</BotaoLink>}
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {o.opcoes.map((op) => (
          <Cartao key={op.id} titulo={op.nome} idTitulo={`o-${op.id}`} className={op.id === o.opcaoAprovadaId ? "border-2 border-primaria" : ""}>
            {op.id === o.opcaoAprovadaId && <p className="mb-2"><Selo tom="primaria">Opção aprovada</Selo></p>}
            {op.potenciaKwp != null && <p className="mb-2 text-sm font-semibold">Sistema de {formatarKwp(op.potenciaKwp)}</p>}
            <ul className="flex flex-col gap-1 text-sm">
              {op.itens.map((i) => (
                <li key={i.id} className="flex justify-between gap-2"><span>{i.quantidade.toLocaleString("pt-BR")} × {i.descricao}</span><span className="numeros">{formatarCentavos(Math.round(i.quantidade * i.precoUnitCentavos))}</span></li>
              ))}
            </ul>
            <p className="numeros mt-3 border-t border-borda pt-2 text-right font-titulo text-xl font-extrabold">{formatarCentavos(op.totais.totalCentavos)}</p>
            {veMargem && <p className="text-right text-xs text-texto-suave">Uso interno: custo {formatarCentavos(op.totais.custoCentavos)} · margem {Math.round(op.totais.margem * 100)}%</p>}
          </Cartao>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Cartao titulo="Envio" idTitulo="envio">
          <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-texto-suave">Vendedor</dt><dd>{o.vendedor.nome}</dd>
            {o.enviadoEm && <><dt className="text-texto-suave">Enviado em</dt><dd>{data.format(o.enviadoEm)} · validade {o.validadeDias} dias</dd></>}
            {o.proximoContatoEm && o.status === "ENVIADO" && <><dt className="text-texto-suave">Retornar em</dt><dd>{data.format(o.proximoContatoEm)}</dd></>}
            {o.aprovadoEm && <><dt className="text-texto-suave">Aprovado</dt><dd>{data.format(o.aprovadoEm)} por {o.aprovadoPorNome} ({o.aprovadoVia})</dd></>}
            {o.motivo && <><dt className="text-texto-suave">Motivo</dt><dd>{o.motivo}</dd></>}
          </dl>
          {o.status === "RASCUNHO" && (
            <Formulario acao={acaoOrcamento}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="acao" value="enviar" /><BotaoEnviar>Marcar como enviado e gerar link</BotaoEnviar></Formulario>
          )}
          {o.status !== "RASCUNHO" && (
            <div className="flex flex-col gap-2">
              <label htmlFor="link" className="text-sm font-semibold">Link para o cliente aprovar</label>
              <input id="link" readOnly value={link} className="min-h-11 rounded-xl border border-borda-forte bg-fundo px-3 text-sm" />
              {zap && o.status === "ENVIADO" && <BotaoLink href={`${zap}?text=${msg}`}>Enviar pelo WhatsApp</BotaoLink>}
            </div>
          )}
          {o.observacoes && <p className="mt-3 text-sm whitespace-pre-line text-texto-suave">{o.observacoes}</p>}
        </Cartao>
        {aberto && (
          <div className="flex flex-col gap-4">
            {o.notasInternas && (
              <Cartao titulo="Histórico de retornos (interno)" idTitulo="notas"><p className="text-sm whitespace-pre-line">{o.notasInternas}</p></Cartao>
            )}
            {o.status === "ENVIADO" && (
              <>
                <Cartao titulo="Registrar retorno" idTitulo="retorno">
                  <Formulario acao={acaoOrcamento} className="grid grid-cols-1 gap-3 sm:grid-cols-2" rotulo="Registrar retorno">
                    <input type="hidden" name="id" value={o.id} /><input type="hidden" name="acao" value="retorno" />
                    <Campo rotulo="Próximo contato" nome="proximoContatoEm" nomeErro="proximoContatoEm" type="date" required />
                    <Campo rotulo="O que foi conversado" nome="nota" />
                    <div><BotaoEnviar variante="contorno">Salvar retorno</BotaoEnviar></div>
                  </Formulario>
                </Cartao>
                {veMargem && <Cartao titulo="Cliente aprovou por outro meio" idTitulo="aprovar">
                  <Formulario acao={acaoOrcamento} className="grid grid-cols-1 gap-3 sm:grid-cols-2" rotulo="Registrar aprovação">
                    <input type="hidden" name="id" value={o.id} /><input type="hidden" name="acao" value="aprovar" />
                    <Selecao rotulo="Opção" nome="opcaoId" opcoes={o.opcoes.map((x) => ({ valor: x.id, rotulo: `${x.nome} · ${formatarCentavos(x.totais.totalCentavos)}` }))} />
                    <Selecao rotulo="Como" nome="via" opcoes={[{ valor: "ASSINATURA", rotulo: "Assinatura" }, { valor: "WHATSAPP", rotulo: "WhatsApp" }, { valor: "TELEFONE", rotulo: "Telefone" }]} />
                    <Campo rotulo="Nome de quem aprovou" nome="nome" defaultValue={o.cliente.nome} />
                    <div className="flex items-end"><BotaoEnviar>Registrar aprovação</BotaoEnviar></div>
                  </Formulario>
                </Cartao>}
              </>
            )}
            <Cartao titulo="Encerrar" idTitulo="encerrar">
              <Formulario acao={acaoOrcamento} className="flex flex-wrap items-end gap-3" rotulo="Recusar orçamento">
                <input type="hidden" name="id" value={o.id} /><input type="hidden" name="acao" value="recusar" />
                <div className="min-w-56 flex-1"><Campo rotulo="Motivo da recusa" nome="motivo" idCampo="motivo-recusa" nomeErro="_" /></div>
                <BotaoEnviar variante="perigo">Cliente recusou</BotaoEnviar>
              </Formulario>
            </Cartao>
          </div>
        )}
        {o.status === "APROVADO" && (
          <Cartao titulo="Marcos da venda" idTitulo="marcos">
            <p className="mb-3 text-sm text-texto-suave">Cada marco libera a parcela da comissão correspondente.</p>
            <p className="mb-3"><BotaoLink href={`/ordens-de-servico/nova?orcamentoId=${o.id}`} variante="contorno">Gerar ordem de serviço</BotaoLink></p>
            <div className="flex flex-wrap gap-2">
              {o.pagamentoEm ? <Selo tom="primaria">Pagamento recebido em {data.format(o.pagamentoEm)}</Selo> : (
                <Formulario acao={marcoVenda}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="marco" value="PAGAMENTO" /><BotaoEnviar variante="contorno">Pagamento recebido</BotaoEnviar></Formulario>
              )}
              {o.concluidoEm ? <Selo tom="primaria">Concluído em {data.format(o.concluidoEm)}</Selo> : (
                <Formulario acao={marcoVenda}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="marco" value="CONCLUSAO" /><BotaoEnviar variante="contorno">Serviço concluído</BotaoEnviar></Formulario>
              )}
            </div>
          </Cartao>
        )}
        {o.status === "APROVADO" && (
          <Cartao titulo="Cancelar venda" idTitulo="cancelar">
            <p className="mb-2 text-sm text-texto-suave">Comissões ainda não pagas são canceladas; as pagas viram estorno.</p>
            <Formulario acao={acaoOrcamento} className="flex flex-wrap items-end gap-3" rotulo="Cancelar venda">
              <input type="hidden" name="id" value={o.id} /><input type="hidden" name="acao" value="cancelar" />
              <div className="min-w-56 flex-1"><Campo rotulo="Motivo" nome="motivo" idCampo="motivo-cancel" nomeErro="_" /></div>
              <BotaoEnviar variante="perigo">Cancelar venda</BotaoEnviar>
            </Formulario>
          </Cartao>
        )}
      </div>
    </>
  );
}
