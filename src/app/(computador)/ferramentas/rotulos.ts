import type { Tom } from "@/components/ui/primitivos";

export const ESTADOS: { valor: "BOM" | "AVARIADO" | "MANUTENCAO" | "PERDIDO" | "BAIXADO"; rotulo: string; tom: Tom }[] = [
  { valor: "BOM", rotulo: "Em bom estado", tom: "primaria" },
  { valor: "AVARIADO", rotulo: "Avariada", tom: "perigo" },
  { valor: "MANUTENCAO", rotulo: "Em manutenção", tom: "destaque" },
  { valor: "PERDIDO", rotulo: "Perdida", tom: "perigo" },
  { valor: "BAIXADO", rotulo: "Baixada", tom: "neutro" },
];

export const estado = (v: string) => ESTADOS.find((e) => e.valor === v) ?? ESTADOS[0];
