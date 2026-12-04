import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Siren, Timer, UserCheck } from "lucide-react";
import { Cronometro } from "@/components/ui/Cronometro";
import { AbasAtendimento } from "@/components/telas/AbasAtendimento";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { filaChamados, metricasPlantao, plantonistas } from "@/servicos/chamados";
import { ROTULO_STATUS_CHAMADO, ROTULO_URGENCIA, TOM_URGENCIA } from "@/lib/plantao";
import { formatarTelefone } from "@/lib/telefone";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Atendimento 24h" };

export default async function Fila() {
  const ctx = await exigirModulo("atendimento");
  const agora = new Date(agoraMs());
  const [fila, tecnicos, m] = await Promise.all([
    filaChamados(ctx, agora),
    plantonistas(ctx, null, agora),
    metricasPlantao(ctx, new Date(agora.getTime() - 30 * 86_400_000), agora),
  ]);
  const deEscala = tecnicos.filter((t) => t.deEscala);
  return (
    <>
      <CabecalhoPagina sobretitulo="Plantão" titulo="Atendimento 24h" acoes={<>{temPerfil(ctx.perfis, "DONO", "ATENDENTE", "ENGENHEIRO") && <BotaoLink href="/atendimento/desempenho" variante="contorno">Desempenho</BotaoLink>}<BotaoLink href="/atendimento/novo">Novo chamado</BotaoLink></>} />
      <AbasAtendimento atual="/atendimento" />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador href="#fila" icone={Siren} rotulo="Chamados abertos" valor={String(fila.length)} detalhe={`${fila.filter((c) => c.status === "ABERTO").length} sem técnico`} tom={fila.some((c) => c.status === "ABERTO") ? "destaque" : undefined} />
        <Indicador href="/atendimento/escala" icone={UserCheck} rotulo="De plantão agora" valor={String(deEscala.length)} detalhe={deEscala.map((t) => `${t.nome}${t.ocupado ? " (ocupado)" : ""}`).join(", ") || "Nenhum técnico na escala"} />
        <Indicador href={temPerfil(ctx.perfis, "DONO", "ATENDENTE", "ENGENHEIRO") ? "/atendimento/desempenho" : undefined} icone={Timer} progresso={m.dentroDoPrazo} rotulo="Chegada média (30 dias)" valor={m.chegadaMediaMin != null ? `${m.chegadaMediaMin} min` : "—"} detalhe={m.dentroDoPrazo != null ? `${Math.round(m.dentroDoPrazo * 100)}% dentro da promessa` : "Sem chamados atendidos"} tom="primaria" />
      </section>
      <Cartao titulo="Fila" idTitulo="fila">
        {fila.length === 0 ? <p className="text-texto-suave">Nenhum chamado aberto.</p> : (
          <ul className="flex flex-col gap-2.5">
            {fila.map((c) => (
              <li key={c.id}>
                <Link href={`/atendimento/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-borda p-3.5 hover:bg-fundo">
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 font-semibold">#{c.numero} · {c.sintoma} <Selo tom={TOM_URGENCIA[c.urgencia]}>{ROTULO_URGENCIA[c.urgencia]}</Selo></span>
                    <span className="block text-sm text-texto-suave">{c.nomeContato} · {formatarTelefone(c.telefone)} · {c.bairro ?? c.endereco}</span>
                    <span className="block text-sm">{ROTULO_STATUS_CHAMADO[c.status]}{c.tecnico ? ` · ${c.tecnico}` : ""}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-xs text-texto-suave">{c.status === "NO_LOCAL" ? "Chegou" : "Chegar em"}</span>
                    {c.status === "NO_LOCAL" ? <Selo tom="primaria">No local</Selo> : <Cronometro segundosRestantes={c.segundosRestantes} className="text-xl" />}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
