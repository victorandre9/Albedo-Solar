import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Marcacoes, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasFerramentas } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { alertasFerramentas, listarFerramentas } from "@/servicos/ferramentas";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novaFerramenta } from "./acoes";
import { estado } from "./rotulos";

export const metadata: Metadata = { title: "Ferramentas" };

export default async function Ferramentas() {
  const ctx = await exigirModulo("ferramentas");
  const agora = new Date(agoraMs());
  const [lista, alertas] = await Promise.all([listarFerramentas(ctx), alertasFerramentas(ctx, agora)]);
  const emCampo = lista.filter((f) => f.responsavelId).length;
  return (
    <>
      <CabecalhoPagina sobretitulo="Operação de campo" titulo="Ferramentas e instrumentos" />
      <AbasFerramentas atual="/ferramentas" />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Com técnicos agora" valor={String(emCampo)} detalhe={`de ${lista.length} itens`} />
        <Indicador rotulo="Calibração vencendo ou vencida" valor={String(alertas.calibracaoVencendo.length)} detalhe="Próximos 30 dias" tom={alertas.calibracaoVencendo.length ? "destaque" : undefined} />
        <Indicador rotulo="Avariadas ou perdidas" valor={String(alertas.problemas.length)} detalhe="Precisam de decisão" tom={alertas.problemas.length ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Itens" idTitulo="itens" className="xl:col-span-3">
          {lista.length === 0 ? <p className="text-texto-suave">Nada cadastrado.</p> : (
            <ul className="divide-y divide-borda">
              {lista.map((f) => {
                const e = estado(f.estado);
                const vencida = f.calibravel && (!f.calibracaoValidaAte || f.calibracaoValidaAte < agora);
                return (
                  <li key={f.id}>
                    <Link href={`/ferramentas/${f.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                      <span className="min-w-0">
                        <span className="block font-semibold">{f.nome} <span className="font-mono text-sm text-texto-suave">{f.codigo}</span></span>
                        <span className="block text-sm text-texto-suave">{f.tipo === "INSTRUMENTO" ? "Instrumento" : "Ferramenta"} · {f.comQuem ? `com ${f.comQuem}` : "no almoxarifado"}{f.calibravel && f.calibracaoValidaAte ? ` · calibrado até ${fmtData.format(f.calibracaoValidaAte)}` : ""}</span>
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {f.estado !== "BOM" && <Selo tom={e.tom}>{e.rotulo}</Selo>}
                        {vencida && <Selo tom="perigo">Calibração vencida</Selo>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Cadastrar" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novaFerramenta} className="grid gap-3" rotulo="Cadastrar ferramenta">
            <Campo rotulo="Nome" nome="nome" placeholder="Alicate amperímetro" />
            <Selecao rotulo="Tipo" nome="tipo" opcoes={[{ valor: "FERRAMENTA", rotulo: "Ferramenta" }, { valor: "INSTRUMENTO", rotulo: "Instrumento de medição" }]} />
            <Campo rotulo="Número de série" nome="numeroSerie" />
            <Marcacoes rotulo="Calibração" nome="calibravel" opcoes={[{ valor: "sim", rotulo: "Precisa de calibração periódica" }]} />
            <AreaTexto rotulo="Observações" nome="observacoes" rows={2} />
            <div><BotaoEnviar>Cadastrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
