import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirApp } from "@/lib/acesso-celular";
import { obterFerramenta } from "@/servicos/ferramentas";
import { ErroDominio } from "@/servicos/erros";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { acaoCautela } from "../acoes";

export const metadata: Metadata = { title: "Técnico · Ferramenta" };

export default async function FerramentaTecnico({ params }: PageProps<"/tecnico/ferramentas/[id]">) {
  const ctx = await exigirApp("tecnico");
  const { id } = await params;
  const f = await obterFerramenta(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; });
  const comigo = f.responsavelId === ctx.usuarioId;
  const vencida = f.calibravel && (!f.calibracaoValidaAte || f.calibracaoValidaAte.getTime() < agoraMs());
  const oculto = (acao: string) => <><input type="hidden" name="id" value={f.id} /><input type="hidden" name="acao" value={acao} /></>;
  return (
    <>
      <CabecalhoCelular linha={<span className="font-mono">{f.codigo}</span>} titulo={f.nome} extra={comigo ? <Selo tom="primaria">Com você</Selo> : undefined} />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <section className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          {f.calibravel && <p className="mb-2 text-sm">{f.calibracaoValidaAte ? `Calibração válida até ${fmtData.format(f.calibracaoValidaAte)}.` : "Sem calibração registrada."} {vencida && <Selo tom="perigo">Não use em laudo</Selo>}</p>}
          {comigo ? (
            <Formulario acao={acaoCautela} className="grid gap-3" rotulo="Devolver ferramenta">
              {oculto("devolver")}
              <Selecao rotulo="Estado na devolução" nome="estado" opcoes={[{ valor: "BOM", rotulo: "Em bom estado" }, { valor: "AVARIADO", rotulo: "Com avaria" }, { valor: "PERDIDO", rotulo: "Perdi / sumiu" }]} />
              <Campo rotulo="O que aconteceu" nome="ocorrencia" ajuda="Obrigatório se avariada ou perdida." />
              <BotaoEnviar>Devolver</BotaoEnviar>
            </Formulario>
          ) : f.responsavelId ? (
            <p>Está com <strong>{f.nomes[f.responsavelId]}</strong>. Peça a devolução antes de usar.</p>
          ) : f.estado !== "BOM" ? (
            <p>Indisponível: {f.estado === "AVARIADO" ? "avariada" : f.estado === "MANUTENCAO" ? "em manutenção" : "fora de uso"}.</p>
          ) : (
            <Formulario acao={acaoCautela} className="grid gap-3" rotulo="Retirar ferramenta">
              {oculto("retirar")}
              <p className="text-sm">Ao retirar, você fica responsável até devolver.</p>
              <BotaoEnviar>Registrar retirada</BotaoEnviar>
            </Formulario>
          )}
        </section>
        <Link href="/tecnico/mais" className="text-center text-sm underline">Minhas ferramentas</Link>
      </main>
    </>
  );
}
