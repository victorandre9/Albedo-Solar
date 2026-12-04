import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { espelho } from "@/servicos/ponto";
import { episDe, listarTiposEpi, rotuloTreinamento, TREINAMENTOS, treinamentosDe } from "@/servicos/pessoas";
import { ErroDominio } from "@/servicos/erros";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { horas } from "@/lib/horas";
import { agoraMs } from "@/lib/tempo";
import { acaoPessoa } from "../acoes";

export const metadata: Metadata = { title: "Pessoa" };

const NOMES = { ENTRADA: "Entrada", SAIDA_INTERVALO: "Saída p/ intervalo", VOLTA_INTERVALO: "Volta do intervalo", SAIDA: "Saída" } as const;
const iso = /^\d{4}-\d{2}-\d{2}$/;

export default async function Pessoa({ params, searchParams }: PageProps<"/pessoas/[id]">) {
  const ctx = await exigirModulo("pessoas");
  const { id } = await params;
  const sp = await searchParams;
  const agora = new Date(agoraMs());
  const hoje = hojeIso(agora);
  const de = typeof sp.de === "string" && iso.test(sp.de) ? sp.de : `${hoje.slice(0, 8)}01`;
  const ate = typeof sp.ate === "string" && iso.test(sp.ate) ? sp.ate : hoje;
  const nf = (e: unknown) => { if (e instanceof ErroDominio) notFound(); throw e; };
  const [esp, treinos, epis, tipos] = await Promise.all([espelho(ctx, id, de, ate).catch(nf), treinamentosDe(ctx, id), episDe(ctx, id), listarTiposEpi(ctx)]);
  const dono = ctx.perfis.includes("DONO");
  const oculto = (acao: string) => <><input type="hidden" name="usuarioId" value={id} /><input type="hidden" name="acao" value={acao} /></>;
  return (
    <>
      <CabecalhoPagina sobretitulo="Pessoas" titulo={esp.nome} acoes={<BotaoLink href="/pessoas" variante="contorno">Voltar</BotaoLink>} />
      <form className="flex flex-wrap items-end gap-2" aria-label="Período do espelho">
        <label className="flex flex-col gap-1 text-sm font-semibold">De<input type="date" name="de" defaultValue={de} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Até<input type="date" name="ate" defaultValue={ate} className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></label>
        <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver período</button>
      </form>
      <section aria-label="Totais do período" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Trabalhado" valor={horas(esp.totais.trabalhadoMin)} detalhe={`Jornada ${horas(esp.jornadaDiariaMin)}/dia`} />
        <Indicador rotulo="Horas extras" valor={horas(esp.totais.extraMin)} detalhe={esp.totais.extraCentavos != null ? `${formatarCentavos(esp.totais.extraCentavos)} (gerencial)` : "Defina o custo da hora"} tom={esp.totais.extraMin ? "destaque" : undefined} />
        <Indicador rotulo="Plantão (sobreaviso)" valor={horas(esp.totais.sobreavisoMin)} detalhe="Separado da jornada" />
        <Indicador rotulo="Acionado no plantão" valor={horas(esp.totais.acionadoMin)} detalhe="Despacho até resolver" />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Espelho de ponto (gerencial)" idTitulo="espelho" className="xl:col-span-2">
          {esp.dias.length === 0 ? <p className="text-texto-suave">Sem marcações no período.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-texto-suave"><th className="py-2 pr-3">Dia</th><th className="pr-3">Marcações</th><th className="pr-3 text-right">Trabalhado</th><th className="text-right">Extra</th></tr></thead>
                <tbody className="divide-y divide-borda">
                  {esp.dias.map((d) => (
                    <tr key={d.dia}>
                      <td className="py-2 pr-3 whitespace-nowrap">{d.dia.split("-").reverse().join("/")} {d.incompleto && <Selo tom="perigo">Incompleto</Selo>}</td>
                      <td className="pr-3">
                        {d.marcas.map((m) => (
                          <details key={m.id} className="inline-block pr-2 align-top">
                            <summary className="cursor-pointer">{fmtHora.format(m.em)}{m.origem === "CORRECAO" ? "*" : ""}</summary>
                            <Formulario acao={acaoPessoa} className="mt-1 flex flex-wrap items-end gap-2" rotulo={`Anular ${NOMES[m.tipo]}`}>
                              {oculto("anular")}<input type="hidden" name="marcacaoId" value={m.id} />
                              <span className="text-xs">{NOMES[m.tipo]}</span>
                              <Campo rotulo="Motivo para anular" nome="justificativa" idCampo={`j-${m.id}`} />
                              <BotaoEnviar variante="contorno">Solicitar anulação</BotaoEnviar>
                            </Formulario>
                          </details>
                        ))}
                      </td>
                      <td className="numeros pr-3 text-right">{horas(d.trabalhadoMin)}</td>
                      <td className="numeros text-right">{d.extraMin ? horas(d.extraMin) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-texto-suave">* incluída por correção aprovada. Clique no horário para solicitar a anulação.</p>
            </div>
          )}
          <Formulario acao={acaoPessoa} className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5" rotulo="Incluir marcação esquecida">
            {oculto("incluir")}
            <Selecao rotulo="Marcação" nome="tipo" opcoes={Object.entries(NOMES).map(([valor, rotulo]) => ({ valor, rotulo }))} />
            <Campo rotulo="Dia" nome="dia" type="date" defaultValue={hoje} nomeErro="em" />
            <Campo rotulo="Hora" nome="hora" type="time" />
            <Campo rotulo="Motivo" nome="justificativa" />
            <div className="flex items-end"><BotaoEnviar variante="contorno">Solicitar inclusão</BotaoEnviar></div>
          </Formulario>
        </Cartao>
        <Cartao titulo="Treinamentos" idTitulo="treinamentos">
          <ul className="mb-4 divide-y divide-borda text-sm">
            {treinos.map((t) => (
              <li key={t.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{t.tipo === "OUTRO" ? t.descricao : rotuloTreinamento(t.tipo)} · {fmtData.format(t.realizadoEm)}{t.entidade && ` · ${t.entidade}`}</span>
                <Selo tom={t.validoAte < agora ? "perigo" : "primaria"}>{t.validoAte < agora ? "Vencido" : "Válido"} até {fmtData.format(t.validoAte)}</Selo>
              </li>
            ))}
            {treinos.length === 0 && <li className="text-texto-suave">Nenhum registrado.</li>}
          </ul>
          <Formulario acao={acaoPessoa} className="grid grid-cols-2 gap-3" rotulo="Registrar treinamento">
            {oculto("treinamento")}
            <Selecao rotulo="Treinamento" nome="tipo" opcoes={TREINAMENTOS.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))} />
            <Campo rotulo="Qual (se outro)" nome="descricao" />
            <Campo rotulo="Realizado em" nome="realizadoEm" type="date" />
            <Campo rotulo="Válido até" nome="validoAte" type="date" ajuda="Em branco: usa o prazo de reciclagem da empresa." />
            <Campo rotulo="Entidade" nome="entidade" />
            <div className="flex items-end"><BotaoEnviar variante="contorno">Registrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
        <Cartao titulo="EPIs em uso" idTitulo="epis">
          <ul className="mb-4 divide-y divide-borda text-sm">
            {epis.map((e) => (
              <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{e.quantidade}× {e.tipo.nome}{e.tipo.ca && ` · CA ${e.tipo.ca}`} · entregue {fmtData.format(e.entregueEm)}</span>
                {e.trocarAte && <Selo tom={e.trocarAte < agora ? "perigo" : "neutro"}>Trocar até {fmtData.format(e.trocarAte)}</Selo>}
              </li>
            ))}
            {epis.length === 0 && <li className="text-texto-suave">Nenhuma entrega.</li>}
          </ul>
          {tipos.length === 0 ? <p className="text-sm text-texto-suave">Cadastre os tipos de EPI primeiro.</p> : (
            <Formulario acao={acaoPessoa} className="grid grid-cols-2 gap-3" rotulo="Entregar EPI">
              {oculto("epi")}
              <Selecao rotulo="EPI" nome="tipoEpiId" opcoes={tipos.map((t) => ({ valor: t.id, rotulo: t.nome }))} />
              <Campo rotulo="Quantidade" nome="quantidade" type="number" defaultValue={1} />
              <div><BotaoEnviar variante="contorno">Registrar entrega</BotaoEnviar></div>
            </Formulario>
          )}
        </Cartao>
        {dono && (
          <Cartao titulo="Custo da hora (gerencial)" idTitulo="custo">
            <Formulario acao={acaoPessoa} className="flex flex-wrap items-end gap-2" rotulo="Custo da hora">
              {oculto("custo")}
              <div className="min-w-48 flex-1"><Campo rotulo="Custo da hora (R$)" nome="custo" nomeErro="_" inputMode="decimal" ajuda="Usado em horas extras e margem. Não é folha de pagamento." /></div>
              <BotaoEnviar variante="contorno">Salvar</BotaoEnviar>
            </Formulario>
          </Cartao>
        )}
      </div>
    </>
  );
}
