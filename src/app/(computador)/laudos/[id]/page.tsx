import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { obterLaudo, rotuloLaudo } from "@/servicos/laudos";
import { ErroDominio } from "@/servicos/erros";
import { fmtData } from "@/lib/datas";
import { formatarCentavos } from "@/lib/dinheiro";
import { acaoLaudo, inspecao } from "../acoes";

export const metadata: Metadata = { title: "Laudo" };

const CONCLUSAO = { CONFORME: "Conforme", CONFORME_COM_RESSALVAS: "Conforme com ressalvas", NAO_CONFORME: "Não conforme" } as const;
const RES = [{ v: "OK", r: "Ok" }, { v: "NC", r: "Não conforme" }, { v: "NA", r: "Não se aplica" }] as const;

export default async function Laudo({ params }: PageProps<"/laudos/[id]">) {
  const ctx = await exigirModulo("laudos");
  const { id } = await params;
  const l = await obterLaudo(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; });
  const rascunho = l.status === "RASCUNHO";
  const resp = (itemId: string) => l.checklist.find((r) => r.itemId === itemId);
  const instr = l.instrumentos.map((i) => ({ valor: i.id, rotulo: `${i.nome} (${i.codigo})${i.calibravel && (!i.calibracaoValidaAte || i.calibracaoValidaAte < l.dataInspecao) ? " – sem calibração na data" : ""}` }));
  const oculto = (acao: string) => <><input type="hidden" name="id" value={l.id} /><input type="hidden" name="acao" value={acao} /></>;
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Laudo nº {l.numero} · {rotuloLaudo(l.tipo)} · {l.cliente?.nome} <Selo tom={rascunho ? "destaque" : l.status === "EMITIDO" ? "primaria" : "neutro"}>{rascunho ? "Rascunho" : l.status === "EMITIDO" ? `Emitido · válido até ${l.validoAte && fmtData.format(l.validoAte)}` : "Cancelado"}</Selo></>}
        titulo={l.titulo}
        acoes={<>{l.status === "EMITIDO" && <BotaoLink href={`/laudos/${l.id}/imprimir`}>Abrir para PDF</BotaoLink>}<BotaoLink href="/laudos" variante="contorno">Voltar</BotaoLink></>} />
      {!rascunho ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Cartao titulo="Resultado" idTitulo="resultado">
            <p className="mb-2"><strong>{l.conclusao && CONCLUSAO[l.conclusao]}</strong> · inspeção {fmtData.format(l.dataInspecao)} · {l.responsavel}</p>
            <p className="text-sm whitespace-pre-line">{l.parecer}</p>
            {l.recomendacoes && <p className="mt-2 text-sm whitespace-pre-line"><strong>Recomendações:</strong> {l.recomendacoes}</p>}
          </Cartao>
          <Cartao titulo="ART e renovação" idTitulo="art">
            <p className="mb-3 text-sm">{l.art ? <>ART <strong>{l.art.numero}</strong> ({l.art.status === "BAIXADA" ? "baixada" : "registrada"})</> : <>Sem ART. <Link className="underline" href={`/laudos/art?laudoId=${l.id}`}>Registrar ART</Link></>}</p>
            {l.status === "EMITIDO" && (
              <Formulario acao={acaoLaudo} rotulo="Proposta de renovação">
                {oculto("renovar")}
                <BotaoEnviar variante="contorno">{l.propostaRenovacaoId ? "Proposta de renovação já criada" : `Gerar proposta de renovação (${formatarCentavos(l.valorCentavos)})`}</BotaoEnviar>
              </Formulario>
            )}
          </Cartao>
        </div>
      ) : (
        <Formulario acao={inspecao} className="flex flex-col gap-4" rotulo="Inspeção">
          <input type="hidden" name="id" value={l.id} />
          <Cartao titulo="Checklist da inspeção" idTitulo="checklist">
            <p className="mb-2 text-sm text-texto-suave">Itens do modelo da empresa para {rotuloLaudo(l.tipo)}. <Link className="underline" href={`/laudos/modelos?tipo=${l.tipo}`}>Editar modelo</Link></p>
            <ol className="flex flex-col divide-y divide-borda">
              {l.modelo.map((m) => (
                <li key={m.id} className="py-2">
                  <input type="hidden" name="itens" value={m.id} />
                  <fieldset className="min-w-0">
                    <legend className="font-semibold">{m.texto}</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {RES.map((r) => (
                        <label key={r.v} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-borda-forte bg-superficie px-3 text-sm">
                          <input type="radio" name={`r.${m.id}`} value={r.v} defaultChecked={(resp(m.id)?.resultado ?? "NA") === r.v} className="size-4 accent-[var(--cor-primaria)]" />{r.r}
                        </label>
                      ))}
                    </div>
                    <div className="mt-2"><Campo rotulo="Observação" nome={`o.${m.id}`} idCampo={`o-${m.id}`} defaultValue={resp(m.id)?.obs ?? ""} /></div>
                  </fieldset>
                </li>
              ))}
            </ol>
          </Cartao>
          <Cartao titulo="Medições" idTitulo="medicoes">
            <p className="mb-2 text-sm text-texto-suave">Instrumento sem calibração válida na data da inspeção impede a emissão.</p>
            <div className="flex flex-col gap-3">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const m = l.medicoes[i];
                return (
                  <div key={i} className="grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_2fr]">
                    <Campo rotulo={`Medição ${i + 1}`} nome={`m${i}.d`} idCampo={`m${i}d`} defaultValue={m?.descricao ?? ""} placeholder={i === 0 ? "Resistência de aterramento" : ""} />
                    <Campo rotulo="Valor" nome={`m${i}.v`} idCampo={`m${i}v`} defaultValue={m?.valor ?? ""} />
                    <Campo rotulo="Unidade" nome={`m${i}.u`} idCampo={`m${i}u`} defaultValue={m?.unidade ?? ""} />
                    <Selecao rotulo="Instrumento" nome={`m${i}.i`} idCampo={`m${i}i`} vazio="—" opcoes={instr} defaultValue={m?.instrumentoId ?? ""} />
                  </div>
                );
              })}
            </div>
          </Cartao>
          <Cartao titulo="Conclusão" idTitulo="sec-conclusao">
            <div className="grid gap-3">
              <Selecao rotulo="Conclusão" nome="conclusao" vazio="Escolha" opcoes={Object.entries(CONCLUSAO).map(([valor, rotulo]) => ({ valor, rotulo }))} defaultValue={l.conclusao ?? ""} />
              <AreaTexto rotulo="Parecer técnico" nome="parecer" rows={4} defaultValue={l.parecer ?? ""} />
              <AreaTexto rotulo="Recomendações" nome="recomendacoes" rows={3} defaultValue={l.recomendacoes ?? ""} ajuda="Obrigatório se houver ressalvas ou não conformidade." />
              <div className="flex flex-wrap gap-2">
                <BotaoEnviar variante="contorno">Salvar rascunho</BotaoEnviar>
                <BotaoEnviar name="emitir" value="sim">Salvar e emitir</BotaoEnviar>
              </div>
            </div>
          </Cartao>
        </Formulario>
      )}
      {rascunho && (
        <Formulario acao={acaoLaudo} rotulo="Cancelar laudo">{oculto("cancelar")}<BotaoEnviar variante="perigo">Cancelar rascunho</BotaoEnviar></Formulario>
      )}
    </>
  );
}
