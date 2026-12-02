import type { MetadataRoute } from "next";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";

export default function manifest(): MetadataRoute.Manifest {
  const tema = temaDaEmpresaAtual();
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
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
