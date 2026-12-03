import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { minhasFerramentas } from "@/servicos/ferramentas";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Técnico · Mais" };

export default async function MaisTecnico() {
  const ctx = await exigirApp("tecnico");
  const ferramentas = await minhasFerramentas(ctx);
  const agora = agoraMs();
  return (
    <>
      <CabecalhoCelular linha="Ferramentas, EPI e treinamentos" titulo="Mais" />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <section aria-labelledby="minhas" className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3.5">
          <h2 id="minhas" className="mb-2 font-semibold">Ferramentas com você</h2>
          {ferramentas.length === 0 ? <p className="text-sm text-texto-suave">Nenhuma. Leia o QR da etiqueta para retirar.</p> : (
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
      </main>
    </>
  );
}
