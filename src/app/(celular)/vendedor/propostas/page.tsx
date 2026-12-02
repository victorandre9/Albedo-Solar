import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { exigirApp } from "@/lib/acesso-celular";
import { listarOrcamentos } from "@/servicos/orcamentos";
import { formatarCentavos } from "@/lib/dinheiro";
import { STATUS_ORC } from "@/lib/rotulos-dominio";

export const metadata: Metadata = { title: "Propostas" };

export default async function Propostas() {
  const ctx = await exigirApp("vendedor");
  const lista = await listarOrcamentos(ctx, {});
  return (
    <>
      <CabecalhoCelular linha={`${lista.length} propostas`} titulo="Propostas" />
      <main className="flex flex-col gap-2 px-3.5 py-3">
        <Link href="/comercial/orcamentos/novo" className="fundo-acao flex min-h-12 items-center justify-center rounded-xl font-bold text-sobre-acao">Novo orçamento</Link>
        <ul className="flex flex-col gap-2">
          {lista.map((o) => {
            const aprovada = o.opcoes.find((x) => x.id === o.opcaoAprovadaId);
            const valor = aprovada?.totais.totalCentavos ?? Math.max(...o.opcoes.map((x) => x.totais.totalCentavos));
            return (
              <li key={o.id}>
                <Link href={`/comercial/orcamentos/${o.id}`} className="relevo block rounded-[18px] border border-borda bg-superficie px-4 py-3">
                  <span className="flex items-center justify-between gap-2"><span className="font-semibold">#{o.numero} {o.titulo}</span><Selo tom={STATUS_ORC[o.status][1]}>{STATUS_ORC[o.status][0]}</Selo></span>
                  <span className="block text-sm text-texto-suave">{o.cliente.nome}</span>
                  <span className="numeros block font-titulo text-lg font-extrabold">{formatarCentavos(valor)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
    </>
  );
}
