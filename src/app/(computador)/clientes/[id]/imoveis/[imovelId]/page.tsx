import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { CamposImovel } from "@/components/telas/CamposImovel";
import { exigirModulo } from "@/lib/sessao";
import { obterImovel } from "@/servicos/clientes";
import { ErroDominio } from "@/servicos/erros";
import { podeEditarClientes } from "@/lib/permissoes-dominio";
import { salvarImovel } from "../../../acoes";

export const metadata: Metadata = { title: "Imóvel" };

export default async function FichaImovel({ params }: PageProps<"/clientes/[id]/imoveis/[imovelId]">) {
  const ctx = await exigirModulo("clientes");
  const { id, imovelId } = await params;
  const i = await obterImovel(ctx, imovelId).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  if (i.clienteId !== id) notFound();
  return (
    <>
      <CabecalhoPagina
        sobretitulo={`Imóvel de ${i.cliente.nome}`}
        titulo={i.apelido ?? `${i.logradouro}${i.numero ? `, ${i.numero}` : ""}`}
        acoes={<BotaoLink href={`/clientes/${id}`} variante="contorno">Voltar ao cliente</BotaoLink>}
      />
      <Cartao titulo="Ficha do imóvel" idTitulo="ficha">
        <Formulario acao={salvarImovel} className="flex flex-col gap-3" rotulo="Ficha do imóvel">
          <input type="hidden" name="id" value={i.id} />
          <input type="hidden" name="clienteId" value={id} />
          <fieldset disabled={!podeEditarClientes(ctx.perfis)} className="contents">
            <CamposImovel i={i} />
          </fieldset>
          {podeEditarClientes(ctx.perfis) && <div><BotaoEnviar>Salvar</BotaoEnviar></div>}
        </Formulario>
      </Cartao>
    </>
  );
}
