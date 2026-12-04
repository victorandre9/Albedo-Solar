import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { exigirModulo } from "@/lib/sessao";
import { listarItens } from "@/servicos/catalogo";
import { podeEditarCatalogo } from "@/lib/permissoes-dominio";
import { formatarCentavos } from "@/lib/dinheiro";
import { AbasEstoque } from "@/components/telas/AbasEstoque";

export const metadata: Metadata = { title: "Catálogo" };

export default async function Catalogo({ searchParams }: PageProps<"/estoque">) {
  const ctx = await exigirModulo("estoque");
  const sp = await searchParams;
  const tipo = sp.tipo === "PRODUTO" ? "PRODUTO" : "SERVICO";
  const q = typeof sp.q === "string" ? sp.q : "";
  const itens = await listarItens(ctx, { tipo, q });
  const aba = (t: string, rotulo: string) => (
    <Link
      href={`/estoque?tipo=${t}`}
      aria-current={tipo === t ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${tipo === t ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}
    >
      {rotulo}
    </Link>
  );
  return (
    <>
      <CabecalhoPagina
        sobretitulo="Estoque e produtos"
        titulo="Catálogo"
        acoes={podeEditarCatalogo(ctx.perfis) && <BotaoLink href={`/estoque/novo?tipo=${tipo}`}>{tipo === "SERVICO" ? "Novo serviço" : "Novo produto"}</BotaoLink>}
      />
      <AbasEstoque atual="/estoque" />
      <nav aria-label="Tipo de item" className="flex flex-wrap gap-2">{aba("SERVICO", "Serviços")}{aba("PRODUTO", "Produtos")}</nav>
      <form role="search" action="/estoque" className="flex gap-2">
        <input type="hidden" name="tipo" value={tipo} />
        <label htmlFor="q" className="sr-only">Buscar no catálogo</label>
        <input id="q" name="q" defaultValue={q} placeholder="Nome ou código" className="min-h-11 min-w-0 flex-1 rounded-xl border border-borda-forte bg-superficie px-3" />
        <button type="submit" className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Buscar</button>
      </form>
      <Cartao>
        {itens.length === 0 ? (
          <p className="text-texto-suave">Nenhum item. {podeEditarCatalogo(ctx.perfis) && "Cadastre o primeiro item pelo botão acima."}</p>
        ) : (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Itens do catálogo">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-texto-suave">
                  <th scope="col" className="py-2 pr-2 font-medium">Item</th>
                  <th scope="col" className="py-2 pr-2 font-medium">Linha</th>
                  <th scope="col" className="py-2 pr-2 text-right font-medium">Preço</th>
                  <th scope="col" className="py-2 pr-2 text-right font-medium">Custo</th>
                  <th scope="col" className="py-2 text-right font-medium">Margem</th>
                </tr>
              </thead>
              <tbody className="numeros">
                {itens.map((i) => {
                  const margem = i.precoCentavos > 0 ? (i.precoCentavos - i.custoCentavos) / i.precoCentavos : 0;
                  return (
                    <tr key={i.id} className="border-t border-borda">
                      <th scope="row" className="py-2.5 pr-2 text-left font-semibold">
                        <Link href={`/estoque/${i.id}`} className="inline-flex min-h-11 items-center gap-2 hover:underline">
                          {i.nome} {i.codigo && <span className="font-normal text-texto-suave">{i.codigo}</span>} {!i.ativo && <Selo>Inativo</Selo>}
                        </Link>
                      </th>
                      <td className="py-2.5 pr-2">{i.linha?.nome ?? "—"}</td>
                      <td className="py-2.5 pr-2 text-right">{formatarCentavos(i.precoCentavos)}/{i.unidade}</td>
                      <td className="py-2.5 pr-2 text-right">{i.custoCentavos ? formatarCentavos(i.custoCentavos) : "—"}</td>
                      <td className="py-2.5 text-right">{i.custoCentavos ? `${Math.round(margem * 100)}%` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>
    </>
  );
}
