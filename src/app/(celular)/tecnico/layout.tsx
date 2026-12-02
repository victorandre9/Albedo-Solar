import { ShellCelular } from "@/components/layout/ShellCelular";
import { exigirApp } from "@/lib/acesso-celular";
import { sair } from "@/app/acoes/sessao";
import { ABAS_TECNICO } from "@/lib/navegacao";

export default async function LayoutTecnico({ children }: LayoutProps<"/tecnico">) {
  await exigirApp("tecnico");
  return (
    <ShellCelular acaoSair={sair} abas={ABAS_TECNICO} rotulo="Navegação do técnico">
      {children}
    </ShellCelular>
  );
}
