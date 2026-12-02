import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModuloEmConstrucao } from "@/components/telas/ModuloEmConstrucao";
import { MODULOS_FUTUROS, moduloPorSlug } from "@/lib/navegacao";

export function generateStaticParams() {
  return MODULOS_FUTUROS.map((m) => ({ modulo: m.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[modulo]">): Promise<Metadata> {
  const { modulo } = await params;
  return { title: moduloPorSlug(modulo)?.rotulo };
}

export default async function PaginaModulo({ params }: PageProps<"/[modulo]">) {
  const { modulo } = await params;
  const item = moduloPorSlug(modulo);
  if (!item || item.fase === 0) notFound();
  return <ModuloEmConstrucao modulo={item} />;
}
