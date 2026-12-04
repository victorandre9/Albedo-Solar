import { AbasSecao } from "@/components/ui/primitivos";

export function AbasEstoque({ atual }: { atual: string }) {
  const abas = [{ href: "/estoque", rotulo: "Catálogo" }, { href: "/estoque/saldos", rotulo: "Saldos e reposição" }];
  return <AbasSecao rotulo="Seções do estoque" abas={abas} atual={atual} />;
}
