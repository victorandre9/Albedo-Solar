import type { Metadata } from "next";
import { PainelDono } from "@/components/telas/PainelDono";
import { exigirModulo } from "@/lib/sessao";

export const metadata: Metadata = { title: "Painel" };

export default async function Pagina() {
  await exigirModulo("painel");
  return <PainelDono />;
}
