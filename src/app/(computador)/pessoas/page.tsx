import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasPessoas } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { situacaoEquipe, rotuloTreinamento } from "@/servicos/pessoas";
import { correcoesPendentes } from "@/servicos/ponto";
import { fmtData, fmtHora } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { decidir } from "./acoes";

export const metadata: Metadata = { title: "Pessoas" };

const NOMES = { ENTRADA: "Entrada", SAIDA_INTERVALO: "Saída p/ intervalo", VOLTA_INTERVALO: "Volta do intervalo", SAIDA: "Saída" } as const;

export default async function Pessoas() {
  const ctx = await exigirModulo("pessoas");
  const agora = new Date(agoraMs());
  const [equipe, correcoes] = await Promise.all([situacaoEquipe(ctx, agora), correcoesPendentes(ctx)]);
  const emDia = equipe.filter((t) => t.apto && t.epiVencendo.length === 0 && t.treinamentoVencendo.length === 0).length;
  return (
    <>
      <CabecalhoPagina sobretitulo="Operação de campo" titulo="Pessoas" />
      <AbasPessoas atual="/pessoas" dono={ctx.perfis.includes("DONO")} />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Equipe em dia com segurança" valor={equipe.length ? `${Math.round((emDia / equipe.length) * 100)}%` : "—"} detalhe={`${emDia} de ${equipe.length} técnicos`} tom={emDia < equipe.length ? "destaque" : undefined} />
        <Indicador rotulo="Fora da escala (treinamento)" valor={String(equipe.filter((t) => !t.apto).length)} detalhe="Não podem receber plantão nem despacho" tom={equipe.some((t) => !t.apto) ? "destaque" : undefined} />
        <Indicador rotulo="Correções de ponto" valor={String(correcoes.length)} detalhe="Aguardando decisão" tom={correcoes.length ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Equipe de campo" idTitulo="equipe" className="xl:col-span-3">
          {equipe.length === 0 ? <p className="text-texto-suave">Nenhum técnico ativo.</p> : (
            <ul className="divide-y divide-borda">
              {equipe.map((t) => (
                <li key={t.id}>
                  <Link href={`/pessoas/${t.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                    <span className="min-w-0">
                      <span className="block font-semibold">{t.nome}</span>
                      <span className="block text-sm text-texto-suave">{t.treinamentos.length ? t.treinamentos.map((x) => `${x.tipo === "OUTRO" ? x.descricao : rotuloTreinamento(x.tipo)} até ${fmtData.format(x.validoAte)}`).join(" · ") : "Sem treinamentos registrados"}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {!t.apto && <Selo tom="perigo">Sem {t.faltando.join(", ")}</Selo>}
                      {t.treinamentoVencendo.length > 0 && <Selo tom="destaque">Reciclagem próxima</Selo>}
                      {t.epiVencendo.length > 0 && <Selo tom="destaque">EPI: {t.epiVencendo.map((e) => e.tipo.nome).join(", ")}</Selo>}
                      {t.apto && t.treinamentoVencendo.length === 0 && t.epiVencendo.length === 0 && <Selo tom="primaria">Em dia</Selo>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Correções de ponto" idTitulo="correcoes" className="xl:col-span-2">
          <p className="mb-2 text-xs text-texto-suave">Ponto gerencial, sem valor oficial. Nenhum registro é apagado: a anulação fica registrada.</p>
          {correcoes.length === 0 ? <p className="text-texto-suave">Nada pendente.</p> : (
            <ul className="divide-y divide-borda text-sm">
              {correcoes.map((c) => (
                <li key={c.id} className="py-2">
                  <p className="font-semibold">{c.nome}: {c.acao === "INCLUIR" && c.tipo && c.em ? `incluir ${NOMES[c.tipo]} em ${fmtData.format(c.em)} ${fmtHora.format(c.em)}` : c.marcacao ? `anular ${NOMES[c.marcacao.tipo]} de ${fmtData.format(c.marcacao.em)} ${fmtHora.format(c.marcacao.em)}` : "anular marcação"}</p>
                  <p className="text-texto-suave">“{c.justificativa}” · pedido por {c.pedidoPorNome}</p>
                  <div className="mt-2 flex gap-2">
                    <Formulario acao={decidir} rotulo="Aprovar correção"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="decisao" value="aprovar" /><BotaoEnviar>Aprovar</BotaoEnviar></Formulario>
                    <Formulario acao={decidir} rotulo="Recusar correção"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="decisao" value="recusar" /><BotaoEnviar variante="contorno">Recusar</BotaoEnviar></Formulario>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}
