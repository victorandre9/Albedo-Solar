import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { AreaTexto, Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { CartaoChamadoTecnico } from "@/components/telas/CartaoChamadoTecnico";
import { BotaoGps } from "@/components/telas/BotaoGps";
import { exigirApp } from "@/lib/acesso-celular";
import { chamadoAtual } from "@/servicos/chamados";
import { agoraMs } from "@/lib/tempo";
import { acaoChamadoTecnico } from "../acoes";

export const metadata: Metadata = { title: "Chamado atual" };

export default async function ChamadoAtual() {
  const ctx = await exigirApp("tecnico");
  const c = await chamadoAtual(ctx);
  const agora = agoraMs();
  return (
    <>
      <CabecalhoCelular linha="Plantão" titulo="Chamado" />
      <main className="flex flex-col gap-2.5 px-3.5 py-3">
        {!c ? <p className="text-texto-suave">Nenhum chamado atribuído a você no momento.</p> : (
          <CartaoChamadoTecnico c={c} agora={agora}>
            <div className="mt-2 flex flex-col gap-2">
              {c.status === "DESPACHADO" && (
                <>
                  <Formulario acao={acaoChamadoTecnico}>
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="acao" value="aceitar" />
                    <BotaoEnviar className="min-h-12 w-full text-base">Aceitar chamado</BotaoEnviar>
                  </Formulario>
                  <Formulario acao={acaoChamadoTecnico}>
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="acao" value="devolver" />
                    <BotaoEnviar variante="contorno" className="w-full">Recusar e devolver</BotaoEnviar>
                  </Formulario>
                </>
              )}
              {c.status === "A_CAMINHO" && (
                <BotaoGps acao={acaoChamadoTecnico} campos={{ id: c.id, acao: "cheguei" }} permitirSemGps>
                  <MapPin aria-hidden="true" size={18} /> Cheguei
                </BotaoGps>
              )}
              {c.status === "NO_LOCAL" && (
                <Formulario acao={acaoChamadoTecnico} className="flex flex-col gap-2" rotulo="Resolver chamado">
                  <input type="hidden" name="id" value={c.id} /><input type="hidden" name="acao" value="resolver" />
                  <AreaTexto rotulo="O que foi feito" nome="solucao" nomeErro="_" rows={3} />
                  <Campo rotulo="Sem assinatura do cliente? Informe o motivo" nome="semAssinatura" ajuda="Deixe em branco se a assinatura já foi coletada na OS." />
                  <BotaoEnviar className="min-h-12 w-full text-base">Resolvido</BotaoEnviar>
                  {c.osId && <Link href={`/tecnico/os/${c.osId}`} className="flex min-h-12 items-center justify-center rounded-xl border border-borda-forte bg-superficie font-semibold">Fotos, materiais e assinatura</Link>}
                </Formulario>
              )}
            </div>
          </CartaoChamadoTecnico>
        )}
      </main>
    </>
  );
}
