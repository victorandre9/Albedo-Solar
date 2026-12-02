import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { Marca } from "@/components/layout/Marca";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { entrar } from "@/app/acoes/sessao";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar() {
  // Sessão com usuário ainda válido no banco vai direto; inválida fica aqui para novo login.
  if (await carregarContexto((await auth())?.user?.id ?? "")) redirect("/");
  const tema = await temaDaEmpresaAtual();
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
