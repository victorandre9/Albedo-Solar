import { AbasSecao } from "@/components/ui/primitivos";

function Abas({ abas, atual, rotulo }: { abas: { href: string; rotulo: string }[]; atual: string; rotulo: string }) {
  return <AbasSecao rotulo={rotulo} abas={abas} atual={atual} className="print:hidden" />;
}

export function AbasFerramentas({ atual }: { atual: string }) {
  return <Abas rotulo="Seções de ferramentas" atual={atual} abas={[{ href: "/ferramentas", rotulo: "Ferramentas e instrumentos" }, { href: "/ferramentas/etiquetas", rotulo: "Etiquetas QR" }]} />;
}

export function AbasPatrimonio({ atual }: { atual: string }) {
  return <Abas rotulo="Seções do patrimônio" atual={atual} abas={[{ href: "/patrimonio", rotulo: "Bens" }, { href: "/patrimonio/etiquetas", rotulo: "Etiquetas QR" }]} />;
}

export function AbasPessoas({ atual, dono }: { atual: string; dono: boolean }) {
  const abas = [{ href: "/pessoas", rotulo: "Equipe" }, { href: "/pessoas/epi", rotulo: "Tipos de EPI" }];
  if (dono) abas.push({ href: "/pessoas/regras", rotulo: "Jornada e exigências" });
  return <Abas rotulo="Seções de pessoas" atual={atual} abas={abas} />;
}

export function AbasLaudos({ atual }: { atual: string }) {
  return <Abas rotulo="Seções de laudos" atual={atual} abas={[{ href: "/laudos", rotulo: "Laudos" }, { href: "/laudos/vencimentos", rotulo: "Carteira de vencimentos" }, { href: "/laudos/art", rotulo: "ART" }, { href: "/laudos/modelos", rotulo: "Modelos" }]} />;
}
