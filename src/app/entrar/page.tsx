import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { Aquecer } from "@/components/layout/Aquecer";
import { Marca } from "@/components/layout/Marca";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { entrar, entrarDemonstracao } from "@/app/acoes/sessao";
import { modoDemonstracao, PERFIS_DEMONSTRACAO } from "@/lib/demonstracao";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar() {
  // Sessão com usuário ainda válido no banco vai direto; inválida fica aqui para novo login.
  if (await carregarContexto((await auth())?.user?.id ?? "")) redirect("/");
  const tema = await temaDaEmpresaAtual();
  if (modoDemonstracao()) {
    const [nome1, nome2] = tema.marca.partes;
    return (
      <div className="relative min-h-dvh overflow-hidden">
        <Aquecer />
        {/* logo grande translúcida ao fundo (decorativa) */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 flex items-center justify-center">
          <Image src={tema.marca.logo} alt="" width={900} height={900} className="h-[115vmin] w-[115vmin] max-w-none opacity-[0.12]" priority />
        </div>
        <header className="sticky top-0 z-10 border-b border-white/60 bg-superficie/55 shadow-[0_8px_24px_-16px_rgb(23_33_26/0.35)] backdrop-blur-xl backdrop-saturate-150">
          <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-4">
            <Image src={tema.marca.logo} alt={`${nome1}${nome2}`} width={112} height={112} priority className="size-20 shrink-0 drop-shadow-[0_6px_14px_rgb(4_94_3/0.25)] sm:size-28" />
            <div>
              <p className="font-titulo text-3xl font-extrabold tracking-tight sm:text-4xl" aria-hidden="true">
                <span className="texto-marca">{nome1}</span>
                <span className="texto-sol">{nome2}</span>
              </p>
              <p className="text-sm text-texto-suave">Demonstração · dados de exemplo</p>
            </div>
          </div>
        </header>
        <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
          <h1 className="text-xl font-bold">Escolha um tipo de usuário para navegar</h1>
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PERFIS_DEMONSTRACAO.map((p, i) => (
              <li key={p.chave}>
                <Formulario acao={entrarDemonstracao} rotulo={`Entrar como ${p.rotulo}`}>
                  <input type="hidden" name="perfil" value={p.chave} />
                  <button type="submit" className={`vidro ${i % 2 ? "vidro-ouro" : "vidro-verde"} flex min-h-14 w-full flex-col items-start rounded-2xl py-2.5 pr-4 pl-5 text-left hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-texto`}>
                    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-1/2 rounded-t-2xl bg-linear-to-b from-white/50 to-white/0" />
                    <span aria-hidden="true" className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${i % 2 ? "fundo-destaque" : "fundo-marca"}`} />
                    <span className="text-base font-extrabold">{p.rotulo}</span>
                    <span className="text-xs text-texto/80">{p.descricao}</span>
                  </button>
                </Formulario>
              </li>
            ))}
          </ul>
        </main>
      </div>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <Aquecer />
      <Marca marca={tema.marca} tamanho={64} />
      <div>
        <h1 className="text-3xl font-extrabold">Entrar</h1>
        <p className="mt-1 text-texto-suave">Use o e-mail e a senha que o dono da empresa cadastrou.</p>
      </div>
      <Formulario acao={entrar} className="relevo flex flex-col gap-4 rounded-2xl border border-borda bg-superficie p-5" rotulo="Entrar">
        <Campo rotulo="E-mail" nome="email" type="email" autoComplete="username" required inputMode="email" />
        <Campo rotulo="Senha" nome="senha" type="password" autoComplete="current-password" required />
        <BotaoEnviar className="w-full">Entrar</BotaoEnviar>
      </Formulario>
    </main>
  );
}
