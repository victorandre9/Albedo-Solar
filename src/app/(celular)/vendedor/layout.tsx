import { ShellCelular } from "@/components/layout/ShellCelular";
import { ABAS_VENDEDOR_EXTERNO } from "@/lib/navegacao";

export default function LayoutVendedor({ children }: LayoutProps<"/vendedor">) {
  return (
    <ShellCelular abas={ABAS_VENDEDOR_EXTERNO} rotulo="Navegação do vendedor">
      {children}
    </ShellCelular>
  );
}
