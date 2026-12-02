import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { STATUS_ORC } from "@/lib/rotulos-dominio";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { listarOrcamentos, orcamentosPendentes } from "@/servicos/orcamentos";
import { formatarCentavos } from "@/lib/dinheiro";
import { agoraMs } from "@/lib/tempo";

export const metadata: Metadata = { title: "Orçamentos" };

const FILTROS = [
  { v: "pendentes", rotulo: "Pendentes" },
  { v: "RASCUNHO", rotulo: "Rascunhos" },
  { v: "APROVADO", rotulo: "Aprovados" },
  { v: "todos", rotulo: "Todos" },
];

export default async function Orcamentos({ searchParams }: PageProps<"/comercial/orcamentos">) {
  const ctx = await exigirModulo("comercial");
  const f = String((await searchParams).f ?? "pendentes");
  const agora = new Date(agoraMs());
  const pend = f === "pendentes" ? await orcamentosPendentes(ctx, agora) : null;
  const lista = pend ?? (await listarOrcamentos(ctx, { status: f === "todos" ? undefined : [f as "RASCUNHO"] }));
  return (
    <>
      <CabecalhoPagina sobretitulo="Comercial" titulo="Orçamentos" acoes={<BotaoLink href="/comercial/orcamentos/novo">Novo orçamento</BotaoLink>} />
      <AbasComercial atual="/comercial/orcamentos" perfis={ctx.perfis} />
      <nav aria-label="Filtro" className="flex flex-wrap gap-2">
        {FILTROS.map((x) => (
          <Link key={x.v} href={`/comercial/orcamentos?f=${x.v}`} aria-current={f === x.v ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm ${f === x.v ? "fundo-acao font-semibold text-sobre-acao" : "border border-borda bg-superficie"}`}>
            {x.rotulo}
          </Link>
        ))}
      </nav>
      <Cartao>
        {lista.length === 0 ? <p className="text-texto-suave">Nada por aqui.</p> : (
          <ul className="divide-y divide-borda">
            {lista.map((o) => {
              const maior = Math.max(...o.opcoes.map((x) => x.totais.totalCentavos));
              const aprovada = o.opcoes.find((x) => x.id === o.opcaoAprovadaId);
              const p = pend?.find((x) => x.id === o.id);
              return (
                <li key={o.id}>
                  <Link href={`/comercial/orcamentos/${o.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                    <span className="min-w-0">
                      <span className="block font-semibold">#{o.numero} · {o.titulo}</span>
                      <span className="block text-sm text-texto-suave">{o.cliente.nome} · {o.vendedor.nome}{o.linha ? ` · ${o.linha.nome}` : ""}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="numeros font-semibold">{formatarCentavos(aprovada?.totais.totalCentavos ?? maior)}</span>
                      {p && <Selo tom={p.atrasado ? "perigo" : "destaque"}>{p.diasSemRetorno} dias{p.atrasado ? " · retornar" : ""}</Selo>}
                      {p?.vencido && <Selo>Validade vencida</Selo>}
                      <Selo tom={STATUS_ORC[o.status][1]}>{STATUS_ORC[o.status][0]}</Selo>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>
    </>
  );
}
