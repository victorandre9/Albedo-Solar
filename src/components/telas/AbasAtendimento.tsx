import { AbasSecao } from "@/components/ui/primitivos";

const ABAS = [
  { href: "/atendimento", rotulo: "Fila" },
  { href: "/atendimento/novo", rotulo: "Novo chamado" },
  { href: "/atendimento/escala", rotulo: "Escala de plantão" },
];

export function AbasAtendimento({ atual }: { atual: string }) {
  return <AbasSecao rotulo="Seções do atendimento" abas={ABAS} atual={atual} />;
}
