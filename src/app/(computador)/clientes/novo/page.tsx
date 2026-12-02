import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { CamposCliente } from "@/components/telas/CamposCliente";
import { CamposImovel } from "@/components/telas/CamposImovel";
import { exigirModulo } from "@/lib/sessao";
import { podeEditarClientes } from "@/lib/permissoes-dominio";
import { novoCliente } from "../acoes";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NovoCliente() {
  const ctx = await exigirModulo("clientes");
  if (!podeEditarClientes(ctx.perfis)) notFound();
  return (
    <>
      <CabecalhoPagina sobretitulo="Clientes e imóveis" titulo="Novo cliente" acoes={<BotaoLink href="/clientes" variante="contorno">Cancelar</BotaoLink>} />
      <Formulario acao={novoCliente} className="flex flex-col gap-4" rotulo="Novo cliente">
        <Cartao titulo="Cliente" idTitulo="dados"><CamposCliente /></Cartao>
        <Cartao titulo="Endereço do serviço (opcional)" idTitulo="endereco">
          <CamposImovel prefixo="imovel." eletricos={false} />
        </Cartao>
        <div><BotaoEnviar>Cadastrar cliente</BotaoEnviar></div>
      </Formulario>
    </>
  );
}
