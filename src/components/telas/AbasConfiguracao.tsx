import { AbasSecao } from "@/components/ui/primitivos";

const ABAS = [
  { href: "/configuracoes", rotulo: "Empresa e linhas" },
  { href: "/configuracoes/usuarios", rotulo: "Usuários" },
  { href: "/configuracoes/prazos", rotulo: "Prazos e validades" },
];

export function AbasConfiguracao({ atual }: { atual: string }) {
  return <AbasSecao rotulo="Seções de configuração" abas={ABAS} atual={atual} />;
}
