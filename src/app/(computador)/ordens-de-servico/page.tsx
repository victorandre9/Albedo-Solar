import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { agendaEquipe, metricasOS } from "@/servicos/ordens";
import { gerarOsDevidas } from "@/servicos/contratos";
import { fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { STATUS_OS, TIPO_OS } from "@/lib/rotulos-os";
import { BadgeCheck, CheckCheck, RotateCcw } from "lucide-react";

export const metadata: Metadata = { title: "Ordens de serviço" };

export default async function Agenda({ searchParams }: PageProps<"/ordens-de-servico">) {
  const ctx = await exigirModulo("ordens-de-servico");
  // Visitas de contrato entram na agenda sozinhas (prazo de antecedência configurável).
  await gerarOsDevidas(ctx, new Date(agoraMs()));
  const agora = new Date(agoraMs());
  const pedido = String((await searchParams).dia ?? "");
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? pedido : hojeIso(agora);
  const [agenda, m] = await Promise.all([agendaEquipe(ctx, dia), metricasOS(ctx, new Date(agora.getTime() - 30 * 86_400_000), agora)]);
  return (
    <>
      <CabecalhoPagina sobretitulo="Agenda da equipe" titulo="Ordens de serviço" acoes={
        <>
          <form action="/ordens-de-servico" className="flex items-end gap-2">
            <div><label htmlFor="dia" className="text-sm font-semibold">Dia</label><input id="dia" name="dia" type="date" defaultValue={dia} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" /></div>
            <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver</button>
          </form>
          {temPerfil(ctx.perfis, "DONO", "ENGENHEIRO") && <BotaoLink href="/ordens-de-servico/desempenho" variante="contorno">Desempenho da equipe</BotaoLink>}
          <BotaoLink href="/ordens-de-servico/nova">Nova OS</BotaoLink>
        </>
      } />
      <section aria-label="Indicadores" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador icone={CheckCheck} rotulo="Concluídas (30 dias)" valor={String(m.concluidas)} detalhe="Sem contar retornos" />
        <Indicador icone={BadgeCheck} progresso={m.concluidas ? m.primeiraVisita : null} rotulo="Resolvido na 1ª visita" valor={m.concluidas ? `${Math.round(m.primeiraVisita * 100)}%` : "—"} detalhe="OS sem retorno na janela" tom="primaria" />
        <Indicador icone={RotateCcw} progresso={m.concluidas ? m.retrabalho : null} rotulo="Retrabalho" valor={m.concluidas ? `${Math.round(m.retrabalho * 100)}%` : "—"} detalhe={`${m.retornos} retornos`} tom={m.retrabalho > 0.05 ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {agenda.map((t) => (
          <Cartao key={t.id} titulo={t.nome} idTitulo={`t-${t.id}`}>
            {t.ordens.length === 0 ? <p className="text-sm text-texto-suave">Livre.</p> : (
              <ul className="flex flex-col gap-2">
                {t.ordens.map((o) => (
                  <li key={o.id}>
                    <Link href={`/ordens-de-servico/${o.id}`} className="block rounded-xl border border-borda p-2.5 text-sm hover:bg-fundo">
                      <span className="flex justify-between gap-2 font-semibold"><span className="numeros">{o.agendadaPara ? fmtHora.format(o.agendadaPara) : "—"} · #{o.numero}</span><Selo tom={STATUS_OS[o.status][1]}>{STATUS_OS[o.status][0]}</Selo></span>
                      <span className="block">{o.titulo}</span>
                      <span className="block text-texto-suave">{o.cliente} · {TIPO_OS[o.tipo]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        ))}
      </div>
      {agenda.pendentes.length > 0 && (
        <Cartao titulo={`Sem data ou sem técnico (${agenda.pendentes.length})`} idTitulo="pendentes">
          <ul className="divide-y divide-borda text-sm">
            {agenda.pendentes.map((o) => (
              <li key={o.id}><Link href={`/ordens-de-servico/${o.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2 hover:bg-fundo"><span>#{o.numero} · {o.titulo} · {o.cliente}</span><span className="text-texto-suave">{TIPO_OS[o.tipo]}</span></Link></li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}
