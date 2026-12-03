import Link from "next/link";

function Abas({ abas, atual, rotulo }: { abas: { href: string; rotulo: string }[]; atual: string; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="flex flex-wrap gap-2 print:hidden">
      {abas.map((a) => (
        <Link key={a.href} href={a.href} aria-current={a.href === atual ? "page" : undefined}
          className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${a.href === atual ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{a.rotulo}</Link>
      ))}
    </nav>
  );
}

export function AbasFerramentas({ atual }: { atual: string }) {
  return <Abas rotulo="Seções de ferramentas" atual={atual} abas={[{ href: "/ferramentas", rotulo: "Ferramentas e instrumentos" }, { href: "/ferramentas/etiquetas", rotulo: "Etiquetas QR" }]} />;
}

export function AbasPatrimonio({ atual }: { atual: string }) {
  return <Abas rotulo="Seções do patrimônio" atual={atual} abas={[{ href: "/patrimonio", rotulo: "Bens" }, { href: "/patrimonio/etiquetas", rotulo: "Etiquetas QR" }]} />;
}
