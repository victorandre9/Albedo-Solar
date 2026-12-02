import type { Metadata } from "next";
import { MessageCircle, Phone, Search, Users, MapPinned, Megaphone } from "lucide-react";
import { AvisoExemplo, BotaoLink, CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Cronometro } from "@/components/ui/Cronometro";
import { FILA_INTERNO_EXEMPLO as F, type Canal } from "@/lib/exemplo/vendedor-interno";
import { moedaCompacta, moedaInteira, percentual } from "@/lib/formato";

export const metadata: Metadata = { title: "Comercial · Minha fila" };

const ICONE_CANAL: Record<Canal, typeof Phone> = {
  WhatsApp: MessageCircle,
  Telefone: Phone,
  Google: Search,
  "Indicação": Users,
  "Página de bairro": MapPinned,
};

export default function FilaVendedorInterno() {
  const r = F.resumo;
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Vendedora interna · {F.vendedora} <AvisoExemplo /></>}
        titulo="Minha fila"
        acoes={<BotaoLink href="/comercial" variante="contorno">Novo orçamento</BotaoLink>}
      />

      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Leads na fila" valor={String(r.naFila)} detalhe={`Responder em até ${F.prazoRespostaMin} min`} tom="destaque" />
        <Indicador rotulo="1ª resposta média" valor={`${r.primeiraRespostaMin} min`} detalhe="Hoje" />
        <Indicador rotulo="Follow-up hoje" valor={String(r.followUpsHoje)} detalhe="Orçamentos sem retorno há 3+ dias" />
        <Indicador rotulo="Conversão no mês" valor={percentual(r.conversaoMes)} detalhe="Orçamentos aprovados ÷ enviados" />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao
          titulo="Leads aguardando"
          idTitulo="fila"
          className="xl:col-span-3"
          acao={<span className="text-xs text-texto-suave">Sem resposta no prazo, passa para o próximo vendedor</span>}
        >
          <ul className="flex flex-col gap-2.5">
            {F.leads.map((l) => {
              const IconeCanal = ICONE_CANAL[l.canal];
              return (
                <li key={l.id} className="rounded-xl border border-borda p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold">{l.nome}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texto-suave">
                        <span className="inline-flex items-center gap-1">
                          <IconeCanal aria-hidden="true" size={15} /> {l.canal}
                        </span>
                        <span aria-hidden="true">·</span>
                        {l.bairro}
                      </p>
                    </div>
                    <div className="text-right text-sm">
                      <span className="block text-xs text-texto-suave">Responder em</span>
                      <Cronometro segundosRestantes={l.segundosParaResponder} atencaoSegundos={4 * 60} className="text-lg" />
                    </div>
                  </div>
                  <p className="mt-2 text-sm">“{l.mensagem}”</p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Selo tom="secundaria">{l.linha}</Selo>
                    <Selo tom={l.carteira.startsWith("Sem dono") ? "destaque" : "neutro"}>Carteira: {l.carteira}</Selo>
                    <span className="flex-1" />
                    <BotaoLink href="/comercial" variante="contorno" className="min-h-11 text-sm" aria-label={`Passar ${l.nome} para o próximo vendedor`}>Passar</BotaoLink>
                    <BotaoLink href="/comercial" className="min-h-11 text-sm" aria-label={`Atender ${l.nome}`}>Atender</BotaoLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </Cartao>

        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <Cartao titulo="Follow-up de hoje" idTitulo="followup">
            <ul className="divide-y divide-borda">
              {F.followUps.map((f) => (
                <li key={f.cliente} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-semibold">{f.cliente}</p>
                    <p className="text-sm text-texto-suave">{f.linha} · dono: {f.dono}</p>
                  </div>
                  <div className="numeros text-right">
                    <p className="font-semibold">{moedaInteira(f.valor)}</p>
                    <Selo tom={f.dias >= 5 ? "perigo" : "destaque"}>{f.dias} dias sem retorno</Selo>
                  </div>
                </li>
              ))}
            </ul>
          </Cartao>

          <Cartao titulo="Carteiras que apoio" idTitulo="carteiras">
            <p className="mb-3 flex items-center gap-1.5 text-sm text-texto-suave">
              <Megaphone aria-hidden="true" size={15} /> Modo: {F.modoCarteira}
            </p>
            <ul className="flex flex-col gap-2">
              {F.carteirasApoiadas.map((c) => (
                <li key={c.vendedor} className="rounded-xl bg-fundo p-3">
                  <p className="font-semibold">{c.vendedor} <span className="font-normal text-texto-suave">· externo · {c.regiao}</span></p>
                  <p className="numeros mt-1 text-sm text-texto-suave">
                    {c.clientes} clientes · {c.negociosAbertos} negócios abertos · {moedaCompacta(c.valorAberto)}
                  </p>
                </li>
              ))}
            </ul>
          </Cartao>
        </div>
      </div>
    </>
  );
}
