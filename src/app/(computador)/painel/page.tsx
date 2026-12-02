import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AvisoExemplo, BotaoLink, CabecalhoPagina, Cartao, Indicador } from "@/components/ui/primitivos";
import { PAINEL_EXEMPLO as P } from "@/lib/exemplo/painel";
import { moedaCompacta, moedaInteira, percentual } from "@/lib/formato";

export const metadata: Metadata = { title: "Painel" };

/** Escala da barra de margem: 50% de margem preenche a barra toda. */
const MARGEM_CHEIA = 0.5;

export default function PainelDoDono() {
  const r = P.resumo;
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>{P.periodo} <AvisoExemplo /></>}
        titulo="Onde está o dinheiro"
        acoes={
          <>
            <span className="inline-flex min-h-11 items-center px-1 text-texto-suave">Período: este mês</span>
            <BotaoLink href="/financeiro">Exportar planilha</BotaoLink>
          </>
        }
      />

      <section aria-label="Resumo do mês" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Faturamento no mês" valor={moedaCompacta(r.faturamento)} detalhe={`Margem geral ${percentual(r.margemGeral)}`} />
        <Indicador rotulo="Plantão: chegada média" valor={`${r.plantaoChegadaMin} min`} detalhe={`${percentual(r.plantaoDentroDoPrazo)} dentro dos 30 min`} />
        <Indicador rotulo="Resolvido na 1ª visita" valor={percentual(r.primeiraVisita)} detalhe={`Retrabalho ${percentual(r.retrabalho)}`} />
        <Indicador rotulo="Custo escondido" valor={moedaInteira(r.custoEscondido)} detalhe="Hora extra, frota e perdas" tom="destaque" />
      </section>

      <Cartao titulo="Resultado por linha de serviço" idTitulo="linhas">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="linhas">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-texto-suave">
                <th scope="col" className="px-1.5 py-2 font-medium">Linha</th>
                <th scope="col" className="px-1.5 py-2 font-medium">Faturamento</th>
                <th scope="col" className="w-[34%] px-1.5 py-2 font-medium">Margem</th>
                <th scope="col" className="px-1.5 py-2 font-medium">Atendimentos</th>
                <th scope="col" className="px-1.5 py-2 font-medium">Conversão</th>
              </tr>
            </thead>
            <tbody className="numeros">
              {P.linhas.map((l) => (
                <tr key={l.linha} className="border-t border-borda">
                  <th scope="row" className="px-1.5 py-2.5 text-left font-semibold">{l.linha}</th>
                  <td className="px-1.5 py-2.5">{moedaCompacta(l.faturamento)}</td>
                  <td className="px-1.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded bg-fundo shadow-[inset_0_1px_2px_rgb(23_33_26/0.12)]" aria-hidden="true">
                        <div
                          className="fundo-marca h-2 rounded"
                          style={{ width: `${Math.min(100, (l.margem / MARGEM_CHEIA) * 100)}%` }}
                        />
                      </div>
                      {percentual(l.margem)}
                    </div>
                  </td>
                  <td className="px-1.5 py-2.5">{l.volume}</td>
                  <td className="px-1.5 py-2.5">{l.conversao === null ? "—" : percentual(l.conversao)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Cartao titulo="Equipe e operação de campo" idTitulo="equipe" className="lg:col-span-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {P.equipe.map((e) => (
              <Indicador key={e.rotulo} rotulo={e.rotulo} valor={e.valor} detalhe={e.detalhe} tom={e.tom} />
            ))}
          </div>
        </Cartao>

        <Cartao titulo="Decida hoje" idTitulo="decida" className="lg:col-span-2">
          <ul className="flex flex-col gap-2">
            {P.decidaHoje.map((d) => (
              <li key={d.destaque}>
                <Link
                  href={d.href}
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-borda px-3 py-2.5 hover:border-borda-forte hover:bg-fundo"
                >
                  <span className="flex-1">
                    <b>{d.destaque}</b> {d.texto}
                  </span>
                  <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-texto-suave" />
                </Link>
              </li>
            ))}
          </ul>
        </Cartao>
      </div>
    </>
  );
}
