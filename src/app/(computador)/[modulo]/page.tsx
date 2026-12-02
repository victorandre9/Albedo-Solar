import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuloEmConstrucao } from "@/components/telas/ModuloEmConstrucao";
import { FASE_ATUAL, moduloPorSlug } from "@/lib/navegacao";
import { exigirModulo } from "@/lib/sessao";

export async function generateMetadata({ params }: PageProps<"/[modulo]">): Promise<Metadata> {
  const { modulo } = await params;
  return { title: moduloPorSlug(modulo)?.rotulo };
}

export default async function PaginaModulo({ params }: PageProps<"/[modulo]">) {
  const { modulo } = await params;
  const item = moduloPorSlug(modulo);
  if (!item || item.fase <= FASE_ATUAL) notFound();
  await exigirModulo(item.slug);
  return <ModuloEmConstrucao modulo={item} />;
}
