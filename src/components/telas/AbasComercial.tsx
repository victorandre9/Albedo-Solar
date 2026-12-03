import Link from "next/link";
import type { Perfil } from "@/lib/perfis";
import { temPerfil } from "@/lib/permissoes";

export function AbasComercial({ atual, perfis }: { atual: string; perfis: readonly Perfil[] }) {
  const gestao = temPerfil(perfis, "DONO", "GESTOR_COMERCIAL");
  const abas = [
    { href: "/comercial/desempenho", rotulo: gestao ? "Desempenho da equipe" : "Meu desempenho" },
    { href: "/comercial", rotulo: "Minha fila" },
    ...(gestao ? [{ href: "/comercial/leads", rotulo: "Todos os leads" }] : []),
    { href: "/comercial/orcamentos", rotulo: "Orçamentos" },
    { href: "/comercial/funil", rotulo: "Funil de projetos" },
    { href: "/comercial/metas", rotulo: "Metas e comissão" },
    ...(gestao ? [{ href: "/comercial/visitas", rotulo: "Visitas" }, { href: "/comercial/equipe", rotulo: "Equipe e distribuição" }] : []),
  ];
  return (
    <nav aria-label="Seções do comercial" className="flex flex-wrap gap-2">
      {abas.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${
            a.href === atual ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"
          }`}
        >
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}
