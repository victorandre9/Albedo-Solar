import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { CamposItem } from "@/components/telas/CamposItem";
import { exigirModulo } from "@/lib/sessao";
import { podeEditarCatalogo } from "@/lib/permissoes-dominio";
import { listarLinhas } from "@/servicos/configuracao";
import { novoItem } from "../acoes";

export const metadata: Metadata = { title: "Novo item" };

export default async function NovoItem({ searchParams }: PageProps<"/estoque/novo">) {
  const ctx = await exigirModulo("estoque");
  if (!podeEditarCatalogo(ctx.perfis)) notFound();
  const tipo = (await searchParams).tipo === "PRODUTO" ? "PRODUTO" : "SERVICO";
  const linhas = await listarLinhas(ctx, { soAtivas: true });
  return (
    <>
      <CabecalhoPagina sobretitulo="Catálogo" titulo={tipo === "SERVICO" ? "Novo serviço" : "Novo produto"} acoes={<BotaoLink href={`/estoque?tipo=${tipo}`} variante="contorno">Cancelar</BotaoLink>} />
      <Cartao>
        <Formulario acao={novoItem} className="flex flex-col gap-3" rotulo="Novo item">
          <input type="hidden" name="tipo" value={tipo} />
          <CamposItem linhas={linhas} tipo={tipo} />
          <div><BotaoEnviar>Cadastrar</BotaoEnviar></div>
        </Formulario>
      </Cartao>
    </>
  );
}
