import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuloEmConstrucao } from "@/components/telas/ModuloEmConstrucao";
import { ABAS_TECNICO, FASE_ATUAL } from "@/lib/navegacao";

const FUTURAS = ABAS_TECNICO.filter((a) => a.fase > FASE_ATUAL);

export async function generateMetadata({ params }: PageProps<"/tecnico/[aba]">): Promise<Metadata> {
  const { aba } = await params;
  return { title: FUTURAS.find((a) => a.slug === aba)?.rotulo };
}

export default async function PaginaAba({ params }: PageProps<"/tecnico/[aba]">) {
  const { aba } = await params;
  const item = FUTURAS.find((a) => a.slug === aba);
  if (!item) notFound();
  return (
    <main className="p-4">
      <ModuloEmConstrucao modulo={item} />
    </main>
  );
}
