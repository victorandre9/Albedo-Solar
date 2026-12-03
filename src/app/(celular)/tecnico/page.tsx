import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { CartaoChamadoTecnico } from "@/components/telas/CartaoChamadoTecnico";
import { EnviaPosicao } from "@/components/telas/EnviaPosicao";
import { exigirApp } from "@/lib/acesso-celular";
import { chamadoAtual, listarEscala } from "@/servicos/chamados";
import { minhaAgenda } from "@/servicos/ordens";
import { meuVeiculo } from "@/servicos/frota";
import Link from "next/link";
import { diaPorExtenso, fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { informarPosicao } from "./acoes";
import { ResumoMetaTecnico } from "@/components/telas/PainelOperacao";
import { desempenhoTecnico } from "@/servicos/desempenho-operacao";

export const metadata: Metadata = { title: "Técnico · Hoje" };

export default async function HojeTecnico() {
  const ctx = await exigirApp("tecnico");
  const agora = agoraMs();
  const [chamado, escala, agenda, veiculo, meta] = await Promise.all([chamadoAtual(ctx), listarEscala(ctx, new Date(agora), new Date(agora + 86_400_000)), minhaAgenda(ctx, hojeIso(new Date(agora))), meuVeiculo(ctx), desempenhoTecnico(ctx, hojeIso(new Date(agora)).slice(0, 7), ctx.usuarioId, new Date(agora)).catch(() => null)]);
  const meuPlantao = escala.find((e) => e.tecnicoId === ctx.usuarioId);
  const dePlantao = meuPlantao && meuPlantao.inicio.getTime() <= agora;
  return (
    <>
      <CabecalhoCelular
        linha={<>{diaPorExtenso(new Date(agora))}{dePlantao && <> · <b className="text-primaria-texto">de plantão</b></>}</>}
        titulo="Hoje"
        extra={<Selo tom="secundaria">{ctx.nome}</Selo>}
      />
      <EnviaPosicao acao={informarPosicao} ativo={Boolean(dePlantao || chamado)} />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        {meta && <ResumoMetaTecnico p={meta.meta} />}
        {chamado ? <CartaoChamadoTecnico c={chamado} agora={agora} /> : (
          <section className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
            <p className="font-semibold">Nenhum chamado atribuído a você no momento.</p>
            <p className="text-sm text-texto-suave">{meuPlantao ? `Plantão ${dePlantao ? "até" : "começa às"} ${fmtHora.format(dePlantao ? meuPlantao.fim : meuPlantao.inicio)}.` : "Você não está na escala de plantão nas próximas 24 h."}</p>
          </section>
        )}
        <Link href="/tecnico/veiculo" className="relevo flex items-center justify-between gap-3 rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <span>
            <span className="block font-semibold">{veiculo ? `${veiculo.veiculo.modelo} ${veiculo.veiculo.placa}` : "Sem veículo"}</span>
            <span className="block text-[13px] text-texto-suave">{veiculo ? `Checklist aprovado · saída com ${veiculo.uso.kmInicio.toLocaleString("pt-BR")} km` : "Realize o checklist antes da saída"}</span>
          </span>
          <Selo tom={veiculo ? "primaria" : "destaque"}>{veiculo ? "Com você" : "Checklist"}</Selo>
        </Link>
        <h2 className="mt-1 px-1 text-sm font-semibold text-texto-suave">Agenda do dia</h2>
        {agenda.filter((o) => o.chamadoId !== chamado?.id && o.id !== chamado?.osId).length === 0 && <p className="px-1 text-sm text-texto-suave">Nenhuma OS agendada para hoje.</p>}
        <ol className="flex flex-col gap-2.5">
          {agenda.filter((o) => o.id !== chamado?.osId).map((o) => (
            <li key={o.id}>
              <Link href={`/tecnico/os/${o.id}`} className={`relevo block rounded-[18px] border bg-superficie px-4 py-3.5 ${o.status === "EM_EXECUCAO" ? "border-2 border-primaria" : "border-borda"}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="numeros font-titulo text-xl font-extrabold">{o.agendadaPara ? fmtHora.format(o.agendadaPara) : "—"}</span>
                  <Selo tom={o.status === "CONCLUIDA" ? "primaria" : o.status === "EM_EXECUCAO" ? "destaque" : "secundaria"}>{o.status === "CONCLUIDA" ? "Concluída" : o.status === "EM_EXECUCAO" ? "Em execução" : `OS #${o.numero}`}</Selo>
                </span>
                <span className="mt-0.5 block text-base font-semibold">{o.titulo}</span>
                <span className="block text-sm text-texto-suave">{o.cliente}{o.imovel ? ` · ${o.imovel.bairro}` : ""}</span>
              </Link>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
