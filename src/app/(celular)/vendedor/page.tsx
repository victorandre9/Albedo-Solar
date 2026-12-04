import type { Metadata } from "next";
import Link from "next/link";
import { Check, MapPin, Navigation, Plus } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { AreaTexto } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { BotaoCheckin } from "@/components/telas/BotaoCheckin";
import { exigirApp } from "@/lib/acesso-celular";
import { visitasDoDia } from "@/servicos/visitas";
import { extrato } from "@/servicos/comissoes";
import { desempenhoVendedor } from "@/servicos/desempenho";
import { ResumoMinhaMeta } from "@/components/telas/Metas";
import { diaPorExtenso, fmtHora, hojeIso } from "@/lib/datas";
import { formatarCentavos } from "@/lib/dinheiro";
import { agoraMs } from "@/lib/tempo";
import { checkin, concluir } from "./acoes";

export const metadata: Metadata = { title: "Vendedor · Hoje" };

export default async function HojeVendedor() {
  const ctx = await exigirApp("vendedor");
  const agora = new Date(agoraMs());
  const [{ visitas, rota }, ex, d] = await Promise.all([visitasDoDia(ctx, hojeIso(agora)), extrato(ctx), desempenhoVendedor(ctx, hojeIso(agora).slice(0, 7), ctx.usuarioId, agora).catch(() => null)]);
  const proxima = visitas.find((v) => v.status === "AGENDADA");
  return (
    <>
      <CabecalhoCelular linha={diaPorExtenso(agora)} titulo="Hoje" extra={<Selo tom="secundaria">{ctx.nome}</Selo>} />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        {d && <ResumoMinhaMeta cartoes={d.cartoes} href="/vendedor/comissao" />}
        <section aria-labelledby="rota" className="relevo fundo-primaria-suave flex items-center justify-between gap-3 rounded-[18px] px-4 py-3.5">
          <div>
            <h2 id="rota" className="text-lg font-bold text-primaria-texto">Rota do dia</h2>
            <p className="numeros text-sm text-primaria-texto">{visitas.length} visitas · {visitas.filter((v) => v.status === "FEITA").length} feitas</p>
          </div>
          {rota ? (
            <a href={rota} target="_blank" rel="noopener noreferrer" className="fundo-acao flex min-h-12 items-center gap-2 rounded-xl px-4 font-bold text-sobre-acao">
              <Navigation aria-hidden="true" size={18} /> Abrir rota
            </a>
          ) : (
            <Link href="/vendedor/agendar" className="fundo-acao flex min-h-12 items-center gap-2 rounded-xl px-4 font-bold text-sobre-acao"><Plus aria-hidden="true" size={18} /> Agendar</Link>
          )}
        </section>
        {visitas.length === 0 && <p className="px-1 text-texto-suave">Nenhuma visita hoje. Agende pela sua carteira.</p>}
        <ol className="flex flex-col gap-2.5">
          {visitas.map((v) => {
            const eProxima = v.id === proxima?.id;
            return (
              <li key={v.id} className={`relevo rounded-[18px] bg-superficie px-4 py-3.5 ${eProxima ? "border-2 border-primaria" : "border border-borda"}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="numeros font-titulo text-xl font-extrabold">{fmtHora.format(v.agendadaPara)}</span>
                  {v.status === "FEITA" && <Selo tom="primaria"><Check aria-hidden="true" size={13} strokeWidth={3} className="mr-1" />Feita</Selo>}
                  {v.status === "AGENDADA" && v.checkinEm && <Selo tom="destaque">No cliente desde {fmtHora.format(v.checkinEm)}</Selo>}
                  {eProxima && !v.checkinEm && <Selo tom="destaque">Próxima</Selo>}
                </div>
                <p className="mt-0.5 text-base font-semibold">{v.cliente.nome}</p>
                {v.imovel && <p className="flex items-center gap-1 text-sm text-texto-suave"><MapPin aria-hidden="true" size={14} /> {v.imovel.logradouro}{v.imovel.numero ? `, ${v.imovel.numero}` : ""} · {v.imovel.bairro}</p>}
                <p className="mt-1 text-sm">{v.objetivo}</p>
                {v.resultado && <p className="mt-1 text-sm text-texto-suave">Resultado: {v.resultado}</p>}
                {v.status === "AGENDADA" && !v.checkinEm && <BotaoCheckin visitaId={v.id} acao={checkin} />}
                {v.status === "AGENDADA" && v.checkinEm && (
                  <Formulario acao={concluir} className="mt-3 flex flex-col gap-2" rotulo={`Concluir visita a ${v.cliente.nome}`}>
                    <input type="hidden" name="id" value={v.id} />
                    <AreaTexto rotulo="Como foi" nome="resultado" idCampo={`res-${v.id}`} nomeErro="_" rows={2} />
                    <BotaoEnviar className="w-full">Concluir visita</BotaoEnviar>
                  </Formulario>
                )}
              </li>
            );
          })}
        </ol>
        <Link href="/vendedor/comissao" className="relevo flex items-center justify-between gap-3 rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <div>
            <p className="text-sm font-semibold">Minha comissão a receber</p>
            <p className="numeros font-titulo text-[22px] font-extrabold">{formatarCentavos(ex.resumo.aReceberCentavos)}</p>
            <p className="text-[13px] text-texto-suave">Prevista: {formatarCentavos(ex.resumo.previstoCentavos)}</p>
          </div>
          <Selo>Ver extrato</Selo>
        </Link>
      </main>
    </>
  );
}
