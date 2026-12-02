import Link from "next/link";

const ABAS = [
  { href: "/configuracoes", rotulo: "Empresa e linhas" },
  { href: "/configuracoes/usuarios", rotulo: "Usuários" },
  { href: "/configuracoes/prazos", rotulo: "Prazos e validades" },
];

export function AbasConfiguracao({ atual }: { atual: string }) {
  return (
    <nav aria-label="Seções de configuração" className="flex flex-wrap gap-2">
      {ABAS.map((a) => (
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
