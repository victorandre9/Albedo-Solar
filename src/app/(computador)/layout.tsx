import { MenuLateral } from "@/components/layout/MenuLateral";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";

export default function LayoutComputador({ children }: LayoutProps<"/">) {
  const tema = temaDaEmpresaAtual();
  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-lg bg-superficie px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <MenuLateral marca={tema.marca} />
      <main id="conteudo" className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <div className="mx-auto flex max-w-6xl flex-col gap-5">{children}</div>
      </main>
    </div>
  );
}
