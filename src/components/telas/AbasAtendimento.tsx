import Link from "next/link";

const ABAS = [
  { href: "/atendimento", rotulo: "Fila" },
  { href: "/atendimento/novo", rotulo: "Novo chamado" },
  { href: "/atendimento/escala", rotulo: "Escala de plantão" },
];

export function AbasAtendimento({ atual }: { atual: string }) {
  return (
    <nav aria-label="Seções do atendimento" className="flex flex-wrap gap-2">
      {ABAS.map((a) => (
        <Link key={a.href} href={a.href} aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${a.href === atual ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}
