import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { exigirModulo } from "@/lib/sessao";
import { buscarClientes } from "@/servicos/clientes";
import { podeEditarClientes } from "@/lib/permissoes-dominio";
import { ORIGEM } from "@/lib/rotulos-dominio";
import { iniciais } from "@/lib/iniciais";
import { formatarTelefone } from "@/lib/telefone";

export const metadata: Metadata = { title: "Clientes e imóveis" };

export default async function Clientes({ searchParams }: PageProps<"/clientes">) {
  const ctx = await exigirModulo("clientes");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const pagina = Math.max(1, Number(sp.pagina) || 1);
  const r = await buscarClientes(ctx, { q, pagina });
  const paginas = Math.max(1, Math.ceil(r.total / r.porPagina));
  return (
    <>
      <CabecalhoPagina
        sobretitulo={`${r.total} clientes`}
        titulo="Clientes e imóveis"
        acoes={podeEditarClientes(ctx.perfis) && <BotaoLink href="/clientes/novo">Novo cliente</BotaoLink>}
      />
      <form role="search" className="flex gap-2" action="/clientes">
        <label htmlFor="q" className="sr-only">Buscar cliente</label>
        <input id="q" name="q" defaultValue={q} placeholder="Nome, telefone, CPF/CNPJ, rua ou bairro" className="min-h-11 min-w-0 flex-1 rounded-xl border border-borda-forte bg-superficie px-3" />
        <button type="submit" className="fundo-acao inline-flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold text-sobre-acao">
          <Search aria-hidden="true" size={18} /> Buscar
        </button>
      </form>
      <Cartao>
        {r.itens.length === 0 ? (
          <p className="text-texto-suave">{q ? "Nenhum cliente encontrado para essa busca." : "Nenhum cliente cadastrado ainda."}</p>
        ) : (
          <ul className="divide-y divide-borda">
            {r.itens.map((c) => (
              <li key={c.id}>
                <Link href={`/clientes/${c.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo moderno:-mx-2 moderno:flex-nowrap moderno:gap-3 moderno:rounded-2xl moderno:px-2">
                  <span aria-hidden="true" className="hidden size-11 shrink-0 items-center justify-center rounded-full caixa-icone text-sm font-bold moderno:flex">{iniciais(c.nome)}</span>
                  <span className="min-w-0 moderno:flex-1">
                    <span className="block font-semibold">{c.nome} {!c.ativo && <Selo>Inativo</Selo>}</span>
                    <span className="block text-sm text-texto-suave">
                      {[c.whatsapp || c.telefone ? formatarTelefone((c.whatsapp ?? c.telefone)!) : null, [...new Set(c.imoveis.map((i) => i.bairro))].join(", ")].filter(Boolean).join(" · ") || "Sem contato"}
                    </span>
                    {c.origem && <span className="mt-1 hidden moderno:max-[480px]:block"><Selo tom="secundaria">{ORIGEM[c.origem]}</Selo></span>}
                  </span>
                  {c.origem && <span className="moderno:max-[480px]:hidden"><Selo tom="secundaria">{ORIGEM[c.origem]}</Selo></span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {paginas > 1 && (
          <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-2 text-sm">
            {pagina > 1 ? <Link className="min-h-11 inline-flex items-center rounded-xl border border-borda-forte px-4" href={`/clientes?q=${encodeURIComponent(q)}&pagina=${pagina - 1}`}>Anterior</Link> : <span />}
            <span className="text-texto-suave">Página {pagina} de {paginas}</span>
            {pagina < paginas ? <Link className="min-h-11 inline-flex items-center rounded-xl border border-borda-forte px-4" href={`/clientes?q=${encodeURIComponent(q)}&pagina=${pagina + 1}`}>Próxima</Link> : <span />}
          </nav>
        )}
      </Cartao>
    </>
  );
}
