import type { MetadataRoute } from "next";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const tema = await temaDaEmpresaAtual();
  return {
    name: `${tema.marca.nome} · Albedo`,
    short_name: tema.marca.nome,
    description: "App de campo: técnico e vendedor externo.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "pt-BR",
    background_color: tema.cores.fundo,
    theme_color: tema.cores.superficie,
    icons: tema.marca.icones.map((i) => ({
      src: i.src,
      sizes: `${i.tamanho}x${i.tamanho}`,
      type: "image/png",
      purpose: "any",
    })),
  };
}
