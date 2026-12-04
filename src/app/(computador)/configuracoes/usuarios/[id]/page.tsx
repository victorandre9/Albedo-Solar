import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo, Marcacoes, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { listarUsuarios } from "@/servicos/usuarios";
import { PERFIS, ROTULO_PERFIL } from "@/lib/perfis";
import { editarUsuario, trocarSenha } from "../../acoes";

export const metadata: Metadata = { title: "Usuário" };

const OPCOES = PERFIS.map((p) => ({ valor: p, rotulo: ROTULO_PERFIL[p] }));

export default async function Usuario({ params }: PageProps<"/configuracoes/usuarios/[id]">) {
  const ctx = await exigirModulo("configuracoes");
  const { id } = await params;
  const u = (await listarUsuarios(ctx)).find((x) => x.id === id);
  if (!u) notFound();
  return (
    <>
      <CabecalhoPagina sobretitulo="Configurações · Usuários" titulo={u.nome} acoes={<BotaoLink href="/configuracoes/usuarios" variante="contorno">Voltar</BotaoLink>} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Cartao titulo="Dados e perfis" idTitulo="dados">
          <Formulario acao={editarUsuario} className="flex flex-col gap-3" rotulo="Dados do usuário">
            <>
                <input type="hidden" name="id" value={u.id} />
                <Campo rotulo="Nome" nome="nome" defaultValue={u.nome} />
                <p className="text-sm text-texto-suave">E-mail: {u.email}</p>
                <Campo rotulo="Telefone" nome="telefone" type="tel" defaultValue={u.telefone ?? ""} />
                <Campo rotulo="Região" nome="regiao" defaultValue={u.regiao ?? ""} />
                <Marcacoes rotulo="Perfis" nome="perfis" opcoes={OPCOES} marcadas={u.perfis} />
                <Selecao rotulo="Situação" nome="ativo" defaultValue={u.ativo ? "sim" : "nao"} opcoes={[{ valor: "sim", rotulo: "Ativo" }, { valor: "nao", rotulo: "Inativo (acesso bloqueado)" }]} />
                <BotaoEnviar>Salvar</BotaoEnviar>
              </>
          </Formulario>
        </Cartao>
        <Cartao titulo="Redefinir senha" idTitulo="senha">
          <Formulario acao={trocarSenha} className="flex flex-col gap-3" rotulo="Redefinir senha">
            <>
                <input type="hidden" name="id" value={u.id} />
                <Campo rotulo="Nova senha" nome="senha" type="password" autoComplete="new-password" ajuda="Mínimo 10 caracteres." />
                <BotaoEnviar variante="contorno">Redefinir</BotaoEnviar>
              </>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
