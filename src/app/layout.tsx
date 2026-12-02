import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import type { CSSProperties } from "react";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { temaParaVariaveisCss } from "@/lib/tema/tema";
import "./globals.css";

const titulo = Archivo({ variable: "--fonte-titulo", subsets: ["latin"], weight: ["600", "700", "800"] });
const texto = Inter({ variable: "--fonte-texto", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const tema = await temaDaEmpresaAtual();
  return {
    title: { default: `${tema.marca.nome} · Albedo`, template: `%s · ${tema.marca.nome}` },
    description: "Gestão de serviços elétricos. Complemento ao sistema fiscal que a empresa já usa.",
    applicationName: tema.marca.nome,
    appleWebApp: { capable: true, title: tema.marca.nome, statusBarStyle: "default" },
    icons: { icon: tema.marca.favicon, apple: tema.marca.iconeApple },
  };
}

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const tema = await temaDaEmpresaAtual();
  return (
    <html lang="pt-BR" className={`${titulo.variable} ${texto.variable} h-full antialiased`}>
      <body
        className="min-h-full bg-fundo font-sans text-texto"
        style={temaParaVariaveisCss(tema) as CSSProperties}
      >
        {children}
      </body>
    </html>
  );
}
