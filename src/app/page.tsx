import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Marca } from "@/components/layout/Marca";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";

const TELAS = [
  { href: "/painel", titulo: "Painel do dono", texto: "Onde está o dinheiro e o que decidir hoje.", onde: "Computador" },
  { href: "/comercial", titulo: "Fila do vendedor interno", texto: "Leads do WhatsApp e telefone, follow-up e carteiras que apoia.", onde: "Computador" },
  { href: "/tecnico", titulo: "Hoje do técnico", texto: "Chamado de plantão com cronômetro, checklist e agenda.", onde: "Celular" },
  { href: "/vendedor", titulo: "Hoje do vendedor externo", texto: "Visitas com rota, check-in e comissão.", onde: "Celular" },
];

export default function Inicio() {
  const tema = temaDaEmpresaAtual();
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 py-10">
      <Marca marca={tema.marca} tamanho={72} />
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Protótipo · Fase 0</h1>
        <p className="mt-2 text-texto-suave">
          Quatro telas com dados de exemplo. O Albedo complementa o sistema fiscal que a empresa já usa: não emite nota fiscal.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TELAS.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="flex h-full flex-col gap-1 rounded-2xl border border-borda bg-superficie p-5 hover:border-borda-forte"
            >
              <span className="text-xs font-semibold tracking-wider text-texto-suave uppercase">{t.onde}</span>
              <span className="flex items-center justify-between gap-2 font-titulo text-lg font-bold">
                {t.titulo} <ArrowRight aria-hidden="true" size={18} className="text-primaria" />
              </span>
              <span className="text-sm text-texto-suave">{t.texto}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="flex items-start gap-2 rounded-xl bg-destaque-suave p-4 text-sm text-destaque-texto">
        <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
        Todos os números e nomes são exemplos. Login, banco de dados e perfis chegam na Fase 1.
      </p>
    </main>
  );
}
