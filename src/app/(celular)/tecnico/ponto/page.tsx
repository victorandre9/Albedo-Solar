import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { BotaoGps } from "@/components/telas/BotaoGps";
import { exigirApp } from "@/lib/acesso-celular";
import { minhasCorrecoes, opcoesMarcacao, pontoDoDia, type Tipo } from "@/servicos/ponto";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { horas } from "@/lib/horas";
import { marcar, pedir } from "./acoes";

export const metadata: Metadata = { title: "Técnico · Ponto" };

const NOMES: Record<Tipo, string> = { ENTRADA: "Entrada", SAIDA_INTERVALO: "Saída para intervalo", VOLTA_INTERVALO: "Volta do intervalo", SAIDA: "Saída" };
const STATUS = { PENDENTE: "Aguardando", APROVADA: "Aprovada", RECUSADA: "Recusada" } as const;

export default async function Ponto() {
  const ctx = await exigirApp("tecnico");
  const agora = new Date(agoraMs());
  const hoje = hojeIso(agora);
  const [opcoes, dia, correcoes] = await Promise.all([opcoesMarcacao(ctx, agora), pontoDoDia(ctx, ctx.usuarioId, hoje), minhasCorrecoes(ctx)]);
  const [principal, ...outras] = opcoes;
  return (
    <>
      <CabecalhoCelular linha="Controle gerencial · hora do servidor" titulo="Ponto" extra={<Selo tom="primaria">{horas(dia.trabalhadoMin)} hoje</Selo>} />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <section aria-labelledby="marcar" className="relevo flex flex-col gap-2 rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="marcar" className="font-semibold">Marcar agora</h2>
          <BotaoGps acao={marcar} campos={{ tipo: principal }} permitirSemGps>{NOMES[principal]}</BotaoGps>
          {outras.map((o) => (
            <BotaoGps key={o} acao={marcar} campos={{ tipo: o }} permitirSemGps secundario>{NOMES[o]}</BotaoGps>
          ))}
          <p className="text-xs text-texto-suave">A localização é registrada se o aparelho permitir. Requer conexão com a internet.</p>
        </section>
        <section aria-labelledby="hoje" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="hoje" className="mb-1 font-semibold">Hoje</h2>
          {dia.marcacoes.length === 0 ? <p className="text-sm text-texto-suave">Nenhuma marcação.</p> : (
            <ol className="divide-y divide-borda text-sm">
              {dia.marcacoes.map((m) => <li key={m.id} className="flex justify-between py-2"><span>{NOMES[m.tipo]}</span><span className="numeros">{fmtHora.format(m.em)}{m.origem === "CORRECAO" && " (correção)"}</span></li>)}
            </ol>
          )}
          {dia.extraMin > 0 && <p className="mt-2 text-sm">Hora extra hoje: <strong>{horas(dia.extraMin)}</strong></p>}
        </section>
        <section aria-labelledby="corrigir" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="corrigir" className="mb-2 font-semibold">Esqueceu uma marcação?</h2>
          <Formulario acao={pedir} className="grid grid-cols-2 gap-3" rotulo="Solicitar correção">
            <div className="col-span-2"><Selecao rotulo="Marcação" nome="tipo" opcoes={(Object.keys(NOMES) as Tipo[]).map((t) => ({ valor: t, rotulo: NOMES[t] }))} /></div>
            <Campo rotulo="Dia" nome="dia" type="date" defaultValue={hoje} nomeErro="em" />
            <Campo rotulo="Hora" nome="hora" type="time" />
            <div className="col-span-2"><Campo rotulo="Motivo" nome="justificativa" /></div>
            <div className="col-span-2"><BotaoEnviar variante="contorno">Solicitar correção</BotaoEnviar></div>
          </Formulario>
          {correcoes.length > 0 && (
            <ul className="mt-3 divide-y divide-borda text-sm">
              {correcoes.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{c.acao === "INCLUIR" && c.tipo && c.em ? `${NOMES[c.tipo]} ${fmtData.format(c.em)} ${fmtHora.format(c.em)}` : "Anular marcação"}</span>
                  <Selo tom={c.status === "APROVADA" ? "primaria" : c.status === "RECUSADA" ? "perigo" : "destaque"}>{STATUS[c.status]}</Selo>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
