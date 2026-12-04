import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, FileText, MessageCircle, Phone } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { exigirApp } from "@/lib/acesso-celular";
import { buscarClientes } from "@/servicos/clientes";
import { formatarTelefone, linkWhatsapp } from "@/lib/telefone";

export const metadata: Metadata = { title: "Minha carteira" };

const ICONE_BOTAO = "flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-borda-forte";

export default async function Carteira({ searchParams }: PageProps<"/vendedor/clientes">) {
  const ctx = await exigirApp("vendedor");
  const q = String((await searchParams).q ?? "");
  const r = await buscarClientes(ctx, { q });
  return (
    <>
      <CabecalhoCelular linha={`${r.total} clientes`} titulo="Clientes" />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <form role="search" className="flex gap-2" action="/vendedor/clientes">
          <label htmlFor="q" className="sr-only">Buscar cliente</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nome, telefone ou bairro" className="min-h-12 min-w-0 flex-1 rounded-xl border border-borda-forte bg-superficie px-3" />
          <button className="min-h-12 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Buscar</button>
        </form>
        <ul className="flex flex-col gap-2">
          {r.itens.map((c) => {
            const zap = linkWhatsapp(c.whatsapp);
            const fone = c.telefone ?? c.whatsapp;
            return (
              <li key={c.id} className="relevo rounded-[18px] border border-borda bg-superficie px-4 py-3">
                <p className="font-semibold">{c.nome}</p>
                <p className="text-sm text-texto-suave">{[fone && formatarTelefone(fone), [...new Set(c.imoveis.map((i) => i.bairro))].join(", ")].filter(Boolean).join(" · ")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {zap && <a href={zap} className={ICONE_BOTAO} aria-label={`WhatsApp de ${c.nome}`}><MessageCircle aria-hidden="true" size={20} /></a>}
                  {fone && <a href={`tel:${fone}`} className={ICONE_BOTAO} aria-label={`Ligar para ${c.nome}`}><Phone aria-hidden="true" size={20} /></a>}
                  <Link href={`/vendedor/agendar?clienteId=${c.id}`} className={`${ICONE_BOTAO} gap-1 px-3 text-sm font-semibold`}><CalendarPlus aria-hidden="true" size={18} /> Visita</Link>
                  <Link href={`/comercial/orcamentos/novo?clienteId=${c.id}`} className={`${ICONE_BOTAO} gap-1 px-3 text-sm font-semibold`}><FileText aria-hidden="true" size={18} /> Orçamento</Link>
                </div>
              </li>
            );
          })}
        </ul>
        {r.itens.length === 0 && <p className="text-texto-suave">Nenhum cliente na sua carteira{q ? " para essa busca" : ""}.</p>}
      </main>
    </>
  );
}
