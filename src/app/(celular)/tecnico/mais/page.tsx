import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { minhasFerramentas } from "@/servicos/ferramentas";
import { episDe, rotuloTreinamento, treinamentosDe } from "@/servicos/pessoas";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { diasDoPrazo } from "@/servicos/configuracao";

export const metadata: Metadata = { title: "Técnico · Mais" };

export default async function MaisTecnico() {
  const ctx = await exigirApp("tecnico");
  const [ferramentas, epis, treinos, diasAviso] = await Promise.all([minhasFerramentas(ctx), episDe(ctx, ctx.usuarioId), treinamentosDe(ctx, ctx.usuarioId), diasDoPrazo(ctx.empresaId, "alerta.vencimento")]);
  const agora = agoraMs();
  const ultimos = [...new Map([...treinos].reverse().map((t) => [t.tipo === "OUTRO" ? t.id : t.tipo, t])).values()];
  const vence = (d: Date | null) => d != null && d.getTime() - agora < diasAviso * 86_400_000;
  return (
    <>
      <CabecalhoCelular linha="Ferramentas, EPI e treinamentos" titulo="Mais" />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <Link href="/tecnico/desempenho" className="vidro vidro-claro flex min-h-11 items-center justify-between gap-3 rounded-3xl px-4 py-3.5 font-semibold">Minhas metas e indicadores <span aria-hidden="true" className="text-xl text-texto-suave">›</span></Link>
        <section aria-labelledby="minhas" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="minhas" className="mb-2 font-semibold">Ferramentas com você</h2>
          {ferramentas.length === 0 ? <p className="text-sm text-texto-suave">Nenhuma ferramenta. Para retirar, leia o QR Code da etiqueta.</p> : (
            <ul className="divide-y divide-borda">
              {ferramentas.map((f) => (
                <li key={f.id}>
                  <Link href={`/tecnico/ferramentas/${f.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2">
                    <span>{f.nome} <span className="font-mono text-xs text-texto-suave">{f.codigo}</span></span>
                    {f.calibravel && (!f.calibracaoValidaAte || f.calibracaoValidaAte.getTime() < agora)
                      ? <Selo tom="perigo">Calibração vencida</Selo>
                      : f.calibracaoValidaAte && <Selo>até {fmtData.format(f.calibracaoValidaAte)}</Selo>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <form action="/q" className="mt-3 flex items-end gap-2">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold">
              Código da etiqueta
              <input name="codigo" required maxLength={12} autoCapitalize="characters" className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-3 font-mono uppercase" />
            </label>
            <button className="fundo-acao relevo min-h-11 rounded-xl px-4 font-semibold text-sobre-acao">Abrir</button>
          </form>
        </section>
        <section aria-labelledby="treinos" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="treinos" className="mb-2 font-semibold">Treinamentos</h2>
          {ultimos.length === 0 ? <p className="text-sm text-texto-suave">Nenhum registro. Procure o responsável.</p> : (
            <ul className="divide-y divide-borda text-sm">
              {ultimos.map((t) => (
                <li key={t.id} className="flex min-h-11 items-center justify-between gap-2 py-2">
                  <span>{t.tipo === "OUTRO" ? t.descricao : rotuloTreinamento(t.tipo)}</span>
                  <Selo tom={t.validoAte.getTime() < agora ? "perigo" : vence(t.validoAte) ? "destaque" : "primaria"}>{t.validoAte.getTime() < agora ? "Vencido" : `até ${fmtData.format(t.validoAte)}`}</Selo>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="epis" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="epis" className="mb-2 font-semibold">Meus EPIs</h2>
          {epis.length === 0 ? <p className="text-sm text-texto-suave">Nenhuma entrega registrada.</p> : (
            <ul className="divide-y divide-borda text-sm">
              {epis.map((e) => (
                <li key={e.id} className="flex min-h-11 items-center justify-between gap-2 py-2">
                  <span>{e.tipo.nome}{e.tipo.ca && <span className="text-texto-suave"> · CA {e.tipo.ca}</span>}</span>
                  {e.trocarAte && <Selo tom={e.trocarAte.getTime() < agora ? "perigo" : vence(e.trocarAte) ? "destaque" : "neutro"}>{e.trocarAte.getTime() < agora ? "Trocar já" : `trocar até ${fmtData.format(e.trocarAte)}`}</Selo>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
