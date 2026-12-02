import type { Metadata } from "next";
import { HojeTecnico } from "@/components/telas/HojeTecnico";

export const metadata: Metadata = { title: "Técnico · Hoje" };

export default function Pagina() {
  return <HojeTecnico />;
}
