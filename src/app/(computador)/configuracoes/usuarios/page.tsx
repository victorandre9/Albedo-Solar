import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Marcacoes } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasConfiguracao } from "@/components/telas/AbasConfiguracao";
import { exigirModulo } from "@/lib/sessao";
import { listarUsuarios } from "@/servicos/usuarios";
import { PERFIS, ROTULO_PERFIL } from "@/lib/perfis";
import { papel } from "@/lib/rotulos";
import { novoUsuario } from "../acoes";

export const metadata: Metadata = { title: "Usuários" };

const OPCOES_PERFIL = PERFIS.map((p) => ({ valor: p, rotulo: ROTULO_PERFIL[p] }));

export default async function Usuarios() {
  const ctx = await exigirModulo("configuracoes");
  const usuarios = await listarUsuarios(ctx);
  return (
    <>
      <CabecalhoPagina sobretitulo="Configurações" titulo="Usuários" />
      <AbasConfiguracao atual="/configuracoes/usuarios" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo={`Equipe (${usuarios.length})`} idTitulo="equipe" className="xl:col-span-3">
          <ul className="divide-y divide-borda">
            {usuarios.map((u) => (
              <li key={u.id}>
                <Link href={`/configuracoes/usuarios/${u.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                  <span className="min-w-0">
                    <span className="block font-semibold">{u.nome} {!u.ativo && <Selo tom="perigo">Inativo</Selo>}</span>
                    <span className="block text-sm text-texto-suave">{u.email}</span>
                  </span>
                  <span className="text-sm text-texto-suave">{papel(u.perfis)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao titulo="Novo usuário" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoUsuario} className="flex flex-col gap-3" rotulo="Novo usuário">
            <>
                <Campo rotulo="Nome" nome="nome" required />
                <Campo rotulo="E-mail" nome="email" type="email" required />
                <Campo rotulo="Senha inicial" nome="senha" type="password" autoComplete="new-password" required ajuda="Mínimo 10 caracteres. Passe para a pessoa por um canal seguro." />
                <Campo rotulo="Telefone" nome="telefone" type="tel" />
                <Campo rotulo="Região" nome="regiao" ajuda="Usada na distribuição de leads por região." />
                <Marcacoes rotulo="Perfis" nome="perfis" opcoes={OPCOES_PERFIL} />
                <BotaoEnviar>Criar usuário</BotaoEnviar>
              </>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
