import type { Metadata } from "next";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasAtendimento } from "@/components/telas/AbasAtendimento";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { listarEscala } from "@/servicos/chamados";
import { listarEquipe } from "@/servicos/usuarios";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novoPlantao, trocaPlantao } from "../acoes";

export const metadata: Metadata = { title: "Escala de plantão" };

export default async function Escala() {
  const ctx = await exigirModulo("atendimento");
  const agora = new Date(agoraMs());
  const [escala, equipe] = await Promise.all([listarEscala(ctx, new Date(agora.getTime() - 86_400_000), new Date(agora.getTime() + 14 * 86_400_000)), listarEquipe(ctx)]);
  const tecnicos = equipe.filter((u) => u.perfis.includes("TECNICO")).map((u) => ({ valor: u.id, rotulo: u.nome }));
  const edita = temPerfil(ctx.perfis, "DONO", "ENGENHEIRO");
  const hoje = hojeIso(agora);
  return (
    <>
      <CabecalhoPagina sobretitulo="Plantão" titulo="Escala de plantão" />
      <AbasAtendimento atual="/atendimento/escala" />
      <div className="grid gap-4 xl:grid-cols-5">
        <Cartao titulo="Próximos 14 dias" idTitulo="escala" className="xl:col-span-3">
          {escala.length === 0 ? <p className="text-texto-suave">Ninguém escalado.</p> : (
            <ul className="divide-y divide-borda">
              {escala.map((e) => {
                const agoraNele = e.inicio <= agora && e.fim > agora;
                return (
                  <li key={e.id} className="py-3">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">{e.tecnico} {agoraNele && <Selo tom="primaria">De plantão agora</Selo>}</p>
                    <p className="numeros text-sm text-texto-suave">{fmtData.format(e.inicio)} {fmtHora.format(e.inicio)} → {fmtData.format(e.fim)} {fmtHora.format(e.fim)}{e.observacao ? ` · ${e.observacao}` : ""}</p>
                    {e.substituiu && <p className="text-sm">Troca: substituiu {e.substituiu} ({e.motivoTroca})</p>}
                    {edita && (
                      <Formulario acao={trocaPlantao} className="mt-2 flex flex-wrap items-end gap-2" rotulo={`Trocar plantão de ${e.tecnico}`}>
                        <input type="hidden" name="id" value={e.id} />
                        <div className="min-w-40"><Selecao rotulo="Trocar por" nome="tecnicoId" idCampo={`tr-${e.id}`} opcoes={tecnicos.filter((t) => t.valor !== e.tecnicoId)} /></div>
                        <div className="min-w-40 flex-1"><Campo rotulo="Motivo" nome="motivo" idCampo={`mt-${e.id}`} /></div>
                        <BotaoEnviar variante="contorno" className="text-sm">Registrar troca</BotaoEnviar>
                      </Formulario>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>
        {edita && (
          <Cartao titulo="Incluir plantão" idTitulo="novo" className="xl:col-span-2">
            <Formulario acao={novoPlantao} className="grid grid-cols-2 gap-3" rotulo="Incluir plantão">
              <div className="col-span-2"><Selecao rotulo="Técnico" nome="tecnicoId" opcoes={tecnicos} /></div>
              <Campo rotulo="Início (dia)" nome="diaInicio" nomeErro="inicio" type="date" defaultValue={hoje} />
              <Campo rotulo="Hora" nome="horaInicio" type="time" defaultValue="18:00" />
              <Campo rotulo="Fim (dia)" nome="diaFim" nomeErro="fim" type="date" defaultValue={hoje} />
              <Campo rotulo="Hora" nome="horaFim" idCampo="horaFim" type="time" defaultValue="23:59" />
              <div className="col-span-2"><Campo rotulo="Observação" nome="observacao" /></div>
              <div><BotaoEnviar>Incluir</BotaoEnviar></div>
            </Formulario>
            <p className="mt-3 text-xs text-texto-suave">Bloqueio de escala por NR-10/NR-35 vencida entra na Fase 6.</p>
          </Cartao>
        )}
      </div>
    </>
  );
}
