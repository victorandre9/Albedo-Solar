import { AbasSecao } from "@/components/ui/primitivos";

export function AbasFrota({ atual }: { atual: string }) {
  const abas = [{ href: "/frota", rotulo: "Veículos" }, { href: "/frota/checklist", rotulo: "Checklist de saída" }];
  return <AbasSecao rotulo="Seções da frota" abas={abas} atual={atual} />;
}
