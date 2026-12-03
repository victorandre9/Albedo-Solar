import { notFound, redirect } from "next/navigation";
import { obterContexto } from "@/lib/sessao";
import { podeAcessarModulo, temPerfil } from "@/lib/permissoes";
import { porCodigo } from "@/servicos/ferramentas";

/** Destino do QR da etiqueta: técnico vai para retirar/devolver; escritório, para a ficha. */
export default async function LeituraQR({ params }: PageProps<"/q/[codigo]">) {
  const ctx = await obterContexto();
  const { codigo } = await params;
  const r = await porCodigo(ctx, codigo);
  if (!r) notFound();
  if (r.tipo === "FERRAMENTA") {
    if (temPerfil(ctx.perfis, "TECNICO")) redirect(`/tecnico/ferramentas/${r.id}`);
    if (podeAcessarModulo(ctx.perfis, "ferramentas")) redirect(`/ferramentas/${r.id}`);
  } else if (podeAcessarModulo(ctx.perfis, "patrimonio")) redirect(`/patrimonio/${r.id}`);
  notFound();
}
