import { ShellCelular } from "@/components/layout/ShellCelular";
import { ABAS_TECNICO } from "@/lib/navegacao";

export default function LayoutTecnico({ children }: LayoutProps<"/tecnico">) {
  return (
    <ShellCelular abas={ABAS_TECNICO} rotulo="Navegação do técnico">
      {children}
    </ShellCelular>
  );
}
