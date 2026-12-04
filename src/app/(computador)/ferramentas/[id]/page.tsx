import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { obterFerramenta } from "@/servicos/ferramentas";
import { ErroDominio } from "@/servicos/erros";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { acaoFerramenta } from "../acoes";
import { ESTADOS, estado } from "../rotulos";

export const metadata: Metadata = { title: "Ferramenta" };

export default async function Ferramenta({ params }: PageProps<"/ferramentas/[id]">) {
  const ctx = await exigirModulo("ferramentas");
  const { id } = await params;
  const f = await obterFerramenta(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; });
  const e = estado(f.estado);
  const agora = agoraMs();
  const engenheiro = temPerfil(ctx.perfis, "DONO", "ENGENHEIRO");
  const daqui1Ano = hojeIso(new Date(agora + 365 * 86_400_000));
  return (
    <>
      <CabecalhoPagina sobretitulo={<>{f.tipo === "INSTRUMENTO" ? "Instrumento" : "Ferramenta"} · <span className="font-mono">{f.codigo}</span> <Selo tom={e.tom}>{e.rotulo}</Selo></>} titulo={f.nome} acoes={<BotaoLink href="/ferramentas" variante="contorno">Voltar</BotaoLink>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Onde está" idTitulo="onde">
          {f.responsavelId ? (
            <>
              <p className="mb-3">Com <strong>{f.nomes[f.responsavelId]}</strong>.</p>
              <Formulario acao={acaoFerramenta} className="grid grid-cols-2 gap-3" rotulo="Registrar devolução">
                <input type="hidden" name="id" value={f.id} /><input type="hidden" name="acao" value="receber" />
                <Selecao rotulo="Voltou como" nome="estado" opcoes={ESTADOS.slice(0, 2).concat(ESTADOS[3]).map((x) => ({ valor: x.valor, rotulo: x.rotulo }))} />
                <Campo rotulo="Ocorrência" nome="ocorrencia" ajuda="Obrigatória se avariada ou perdida." />
                <div><BotaoEnviar variante="contorno">Receber devolução</BotaoEnviar></div>
              </Formulario>
            </>
          ) : (
            <>
              <p className="mb-3">No almoxarifado. O técnico retira lendo o QR da etiqueta.</p>
              <Formulario acao={acaoFerramenta} className="flex flex-wrap items-end gap-2" rotulo="Mudar estado">
                <input type="hidden" name="id" value={f.id} /><input type="hidden" name="acao" value="estado" />
                <div className="min-w-48 flex-1"><Selecao rotulo="Estado" nome="estado" opcoes={ESTADOS.map((x) => ({ valor: x.valor, rotulo: x.rotulo }))} defaultValue={f.estado} /></div>
                <BotaoEnviar variante="contorno">Salvar estado</BotaoEnviar>
              </Formulario>
            </>
          )}
          {f.numeroSerie && <p className="mt-3 text-sm text-texto-suave">Série: {f.numeroSerie}</p>}
          {f.observacoes && <p className="mt-1 text-sm text-texto-suave">{f.observacoes}</p>}
        </Cartao>
        <Cartao titulo="Cautelas (retiradas e devoluções)" idTitulo="cautelas">
          <ul className="divide-y divide-borda text-sm">
            {f.cautelas.map((c) => (
              <li key={c.id} className="py-2">
                <p className="flex flex-wrap justify-between gap-2">
                  <span>{f.nomes[c.tecnicoId]} · retirou {fmtData.format(c.retiradaEm)} {fmtHora.format(c.retiradaEm)}{c.devolvidaEm && ` · devolveu ${fmtData.format(c.devolvidaEm)} ${fmtHora.format(c.devolvidaEm)}`}</span>
                  {c.estadoDevolucao && c.estadoDevolucao !== "BOM" ? <Selo tom="perigo">{estado(c.estadoDevolucao).rotulo}</Selo> : !c.devolvidaEm && <Selo tom="destaque">Em uso</Selo>}
                </p>
                {c.ocorrencia && <p className="text-texto-suave">Ocorrência: {c.ocorrencia}</p>}
                {c.assinaturaId && <a className="underline" href={`/api/arquivos/${c.assinaturaId}`} target="_blank">assinatura</a>}
              </li>
            ))}
            {f.cautelas.length === 0 && <li className="text-texto-suave">Nunca saiu.</li>}
          </ul>
        </Cartao>
        {(f.calibravel || f.tipo === "INSTRUMENTO") && (
          <Cartao titulo="Calibração" idTitulo="calibracao" className="xl:col-span-2">
            <p className="mb-3">
              {f.calibracaoValidaAte
                ? <>Válida até <strong>{fmtData.format(f.calibracaoValidaAte)}</strong>{f.certificado && <> · certificado {f.certificado}</>} {f.calibracaoValidaAte.getTime() < agora && <Selo tom="perigo">Vencida: não use em laudo</Selo>}</>
                : <Selo tom="perigo">Sem calibração registrada</Selo>}
            </p>
            <ul className="mb-4 divide-y divide-borda text-sm">
              {f.calibracoes.map((c) => <li key={c.id} className="py-2">{fmtData.format(c.em)} → {fmtData.format(c.validaAte)}{c.laboratorio && ` · ${c.laboratorio}`}{c.certificado && ` · ${c.certificado}`}</li>)}
            </ul>
            {engenheiro && (
              <Formulario acao={acaoFerramenta} className="grid grid-cols-2 gap-3 lg:grid-cols-5" rotulo="Registrar calibração">
                <input type="hidden" name="id" value={f.id} /><input type="hidden" name="acao" value="calibrar" />
                <Campo rotulo="Calibrado em" nome="em" type="date" defaultValue={hojeIso(new Date(agora))} />
                <Campo rotulo="Válido até" nome="validaAte" type="date" defaultValue={daqui1Ano} />
                <Campo rotulo="Certificado" nome="certificado" />
                <Campo rotulo="Laboratório" nome="laboratorio" />
                <div className="flex items-end"><BotaoEnviar variante="contorno">Registrar</BotaoEnviar></div>
              </Formulario>
            )}
          </Cartao>
        )}
      </div>
    </>
  );
}
