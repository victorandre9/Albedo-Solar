import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { CartaoChamadoTecnico } from "@/components/telas/CartaoChamadoTecnico";
import { EnviaPosicao } from "@/components/telas/EnviaPosicao";
import { exigirApp } from "@/lib/acesso-celular";
import { chamadoAtual, listarEscala } from "@/servicos/chamados";
import { diaPorExtenso, fmtHora } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { informarPosicao } from "./acoes";

export const metadata: Metadata = { title: "Técnico · Hoje" };

export default async function HojeTecnico() {
  const ctx = await exigirApp("tecnico");
  const agora = agoraMs();
  const [chamado, escala] = await Promise.all([chamadoAtual(ctx), listarEscala(ctx, new Date(agora), new Date(agora + 86_400_000))]);
  const meuPlantao = escala.find((e) => e.tecnicoId === ctx.usuarioId);
  const dePlantao = meuPlantao && meuPlantao.inicio.getTime() <= agora;
  return (
    <>
      <EnviaPosicao acao={informarPosicao} />
      <CabecalhoCelular
        linha={<>{diaPorExtenso(new Date(agora))}{dePlantao && <> · <b className="text-primaria-texto">de plantão</b></>}</>}
        titulo="Hoje"
        extra={<Selo tom="secundaria">{ctx.nome}</Selo>}
      />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        {chamado ? <CartaoChamadoTecnico c={chamado} agora={agora} /> : (
          <section className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
            <p className="font-semibold">Nenhum chamado com você agora.</p>
            <p className="text-sm text-texto-suave">{meuPlantao ? `Plantão ${dePlantao ? "até" : "começa às"} ${fmtHora.format(dePlantao ? meuPlantao.fim : meuPlantao.inicio)}.` : "Você não está na escala de plantão nas próximas 24 h."}</p>
          </section>
        )}
        <section className="rounded-[18px] border border-dashed border-borda-forte bg-superficie px-4 py-3.5 text-sm text-texto-suave">
          Agenda de ordens de serviço chega na Fase 5; ponto, checklist do veículo e estoque do veículo, na Fase 6.
        </section>
      </main>
    </>
  );
}
