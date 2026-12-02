import { ShellCelular } from "@/components/layout/ShellCelular";
import { exigirApp } from "@/lib/acesso-celular";
import { sair } from "@/app/acoes/sessao";
import { ABAS_VENDEDOR_EXTERNO } from "@/lib/navegacao";

export default async function LayoutVendedor({ children }: LayoutProps<"/vendedor">) {
  await exigirApp("vendedor");
  return (
    <ShellCelular acaoSair={sair} abas={ABAS_VENDEDOR_EXTERNO} rotulo="Navegação do vendedor">
      {children}
    </ShellCelular>
  );
}
