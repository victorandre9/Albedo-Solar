import { ShellCelular } from "@/components/layout/ShellCelular";
import { SeletorEstilo } from "@/components/layout/SeletorEstilo";
import { preferenciaDeEstilo, temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { exigirApp } from "@/lib/acesso-celular";
import { sair } from "@/app/acoes/sessao";
import { modoDemonstracao } from "@/lib/demonstracao";
import { ABAS_VENDEDOR_EXTERNO } from "@/lib/navegacao";

export default async function LayoutVendedor({ children }: LayoutProps<"/vendedor">) {
  const ctx = await exigirApp("vendedor");
  const [tema, preferencia] = await Promise.all([temaDaEmpresaAtual(), preferenciaDeEstilo()]);
  return (
    <ShellCelular extra={<SeletorEstilo preferencia={preferencia} daEmpresa={tema.estilo} className="mx-auto max-w-xs" />} inicio="/vendedor" acaoSair={sair} rotuloSair={modoDemonstracao() ? "Trocar usuário" : "Sair"} usuarioId={ctx.usuarioId} abas={ABAS_VENDEDOR_EXTERNO} rotulo="Navegação do vendedor">
      {children}
    </ShellCelular>
  );
}
