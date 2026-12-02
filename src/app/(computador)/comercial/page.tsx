import type { Metadata } from "next";
import { FilaVendedorInterno } from "@/components/telas/FilaVendedorInterno";
import { exigirModulo } from "@/lib/sessao";

export const metadata: Metadata = { title: "Comercial" };

export default async function Pagina() {
  await exigirModulo("comercial");
  return <FilaVendedorInterno />;
}
