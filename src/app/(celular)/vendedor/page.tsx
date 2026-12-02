import type { Metadata } from "next";
import { HojeVendedorExterno } from "@/components/telas/HojeVendedorExterno";

export const metadata: Metadata = { title: "Vendedor · Hoje" };

export default function Pagina() {
  return <HojeVendedorExterno />;
}
