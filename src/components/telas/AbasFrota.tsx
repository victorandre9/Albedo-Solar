import Link from "next/link";

export function AbasFrota({ atual }: { atual: string }) {
  const abas = [{ href: "/frota", rotulo: "Veículos" }, { href: "/frota/checklist", rotulo: "Checklist de saída" }];
  return (
    <nav aria-label="Seções da frota" className="flex flex-wrap gap-2">
      {abas.map((a) => (
        <Link key={a.href} href={a.href} aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${a.href === atual ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{a.rotulo}</Link>
      ))}
    </nav>
  );
}
