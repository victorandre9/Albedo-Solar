import { MenuLateral } from "@/components/layout/MenuLateral";
import { estiloAtual, preferenciaDeEstilo, temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { SeletorEstilo } from "@/components/layout/SeletorEstilo";
import { obterContexto } from "@/lib/sessao";
import { abasEscritorio, modulosVisiveis, rotaInicial } from "@/lib/permissoes";
import { BotaoVoltar } from "@/components/layout/BotaoVoltar";
import { papel } from "@/lib/rotulos";
import { sair } from "@/app/acoes/sessao";
import { modoDemonstracao } from "@/lib/demonstracao";

export default async function LayoutComputador({ children }: LayoutProps<"/">) {
  const [ctx, tema, estilo, preferencia] = await Promise.all([obterContexto(), temaDaEmpresaAtual(), estiloAtual(), preferenciaDeEstilo()]);
  const moderno = estilo === "moderno";
  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-lg bg-superficie px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <BotaoVoltar inicio={rotaInicial(ctx.perfis)} inicios={[rotaInicial(ctx.perfis), "/painel"]} />
      <MenuLateral
        marca={tema.marca}
        grupos={modulosVisiveis(ctx.perfis)}
        usuario={{ nome: ctx.nome, papel: papel(ctx.perfis) }}
        acaoSair={sair}
        rotuloSair={modoDemonstracao() ? "Trocar usuário" : "Sair"}
        estilo={estilo}
        abasInferior={moderno ? abasEscritorio(ctx.perfis) : undefined}
        extraPerfil={<SeletorEstilo preferencia={preferencia} daEmpresa={tema.estilo} />}
      />
      {/* No moderno, o menu inferior flutua sobre o conteúdo: o fim da página ganha espaço para não ficar atrás dele. */}
      <main id="conteudo" className={`min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 ${moderno ? "max-lg:pb-[calc(7rem+env(safe-area-inset-bottom))]" : ""}`}>
        <div className="mx-auto flex max-w-6xl flex-col gap-5">{children}</div>
      </main>
    </div>
  );
}
