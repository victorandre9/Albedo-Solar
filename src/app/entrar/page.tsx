import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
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
    return (
      <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-6 px-4 py-10">
        <Marca marca={tema.marca} tamanho={64} />
        <div>
          <h1 className="text-3xl font-extrabold">Demonstração</h1>
          <p className="mt-1 text-texto-suave">Escolha um tipo de usuário para navegar. Todos os dados são de exemplo.</p>
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PERFIS_DEMONSTRACAO.map((p, i) => (
            <li key={p.chave}>
              <Formulario acao={entrarDemonstracao} rotulo={`Entrar como ${p.rotulo}`}>
                <input type="hidden" name="perfil" value={p.chave} />
                <button type="submit" className={`vidro ${i % 2 ? "vidro-ouro" : "vidro-verde"} group flex min-h-24 w-full flex-col items-start gap-1 rounded-3xl p-5 text-left hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-texto`}>
                  {/* brilho de vidro (decorativo) */}
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-1/2 rounded-t-3xl bg-linear-to-b from-white/50 to-white/0" />
                  <span aria-hidden="true" className={`absolute inset-y-4 left-0 w-1.5 rounded-r-full ${i % 2 ? "fundo-destaque" : "fundo-marca"}`} />
                  <span className="text-xl font-extrabold">{p.rotulo}</span>
                  <span className="text-sm text-texto-suave">{p.descricao}</span>
                </button>
              </Formulario>
            </li>
          ))}
        </ul>
      </main>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-10">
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
