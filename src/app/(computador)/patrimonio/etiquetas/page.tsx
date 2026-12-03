import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { AbasPatrimonio } from "@/components/telas/AbasFerramentas";
import { Etiquetas } from "@/components/telas/Etiquetas";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { listarBens } from "@/servicos/patrimonio";
import { urlBase } from "@/lib/url-base";

export const metadata: Metadata = { title: "Etiquetas do patrimônio" };

export default async function EtiquetasPatrimonio() {
  const ctx = await exigirModulo("patrimonio");
  const [lista, empresa, base] = await Promise.all([listarBens(ctx), dbDaEmpresa(ctx.empresaId).empresa.findFirst({ select: { nome: true } }), urlBase()]);
  return (
    <>
      <div className="print:hidden"><CabecalhoPagina sobretitulo="Patrimônio" titulo="Etiquetas QR" /></div>
      <AbasPatrimonio atual="/patrimonio/etiquetas" />
      <p className="text-sm text-texto-suave print:hidden">Imprima (Ctrl+P) e fixe em cada bem.</p>
      <Etiquetas base={base} marca={empresa?.nome ?? ""} itens={lista.filter((b) => b.situacao !== "BAIXADO").map((b) => ({ codigo: b.codigo, nome: b.nome, detalhe: b.categoria ?? undefined }))} />
    </>
  );
}
