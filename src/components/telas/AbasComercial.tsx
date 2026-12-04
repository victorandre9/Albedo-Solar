import { AbasSecao } from "@/components/ui/primitivos";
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
  return <AbasSecao rotulo="Seções do comercial" abas={abas} atual={atual} />;
}
