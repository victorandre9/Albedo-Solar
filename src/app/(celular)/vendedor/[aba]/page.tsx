import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuloEmConstrucao } from "@/components/telas/ModuloEmConstrucao";
import { ABAS_VENDEDOR_EXTERNO } from "@/lib/navegacao";

const FUTURAS = ABAS_VENDEDOR_EXTERNO.filter((a) => a.fase > 0);

export function generateStaticParams() {
  return FUTURAS.map((a) => ({ aba: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/vendedor/[aba]">): Promise<Metadata> {
  const { aba } = await params;
  return { title: FUTURAS.find((a) => a.slug === aba)?.rotulo };
}

export default async function PaginaAba({ params }: PageProps<"/vendedor/[aba]">) {
  const { aba } = await params;
  const item = FUTURAS.find((a) => a.slug === aba);
  if (!item) notFound();
  return (
    <main className="p-4">
      <ModuloEmConstrucao modulo={item} />
    </main>
  );
}
