import type { Metadata } from "next";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { AbasFerramentas } from "@/components/telas/AbasFerramentas";
import { Etiquetas } from "@/components/telas/Etiquetas";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { listarFerramentas } from "@/servicos/ferramentas";
import { urlBase } from "@/lib/url-base";

export const metadata: Metadata = { title: "Etiquetas de ferramentas" };

export default async function EtiquetasFerramentas() {
  const ctx = await exigirModulo("ferramentas");
  const [lista, empresa, base] = await Promise.all([listarFerramentas(ctx), dbDaEmpresa(ctx.empresaId).empresa.findFirst({ select: { nome: true } }), urlBase()]);
  return (
    <>
      <div className="print:hidden"><CabecalhoPagina sobretitulo="Ferramentas" titulo="Etiquetas QR" /></div>
      <AbasFerramentas atual="/ferramentas/etiquetas" />
      <p className="text-sm text-texto-suave print:hidden">Imprima (Ctrl+P) e fixe em cada item. O QR Code abre o item no celular do usuário conectado.</p>
      <Etiquetas base={base} marca={empresa?.nome ?? ""} itens={lista.map((f) => ({ codigo: f.codigo, nome: f.nome, detalhe: f.numeroSerie ?? undefined }))} />
    </>
  );
}
