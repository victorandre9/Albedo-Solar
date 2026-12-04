import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { Selecao } from "@/components/ui/campos";
import { CamposItem } from "@/components/telas/CamposItem";
import { exigirModulo } from "@/lib/sessao";
import { podeEditarCatalogo } from "@/lib/permissoes-dominio";
import { listarItens, obterItem } from "@/servicos/catalogo";
import { listarLinhas } from "@/servicos/configuracao";
import { ErroDominio } from "@/servicos/erros";
import { salvarComposicao, salvarItem } from "../acoes";

export const metadata: Metadata = { title: "Item do catálogo" };

export default async function Item({ params }: PageProps<"/estoque/[id]">) {
  const ctx = await exigirModulo("estoque");
  const { id } = await params;
  const item = await obterItem(ctx, id).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  const edita = podeEditarCatalogo(ctx.perfis);
  const [linhas, produtos] = await Promise.all([
    listarLinhas(ctx),
    item.tipo === "SERVICO" ? listarItens(ctx, { tipo: "PRODUTO", soAtivos: true }) : Promise.resolve([]),
  ]);
  const ativos = new Set(produtos.map((p) => p.id));
  const opcoesProduto = [
    ...produtos.map((p) => ({ valor: p.id, rotulo: `${p.nome} (${p.unidade})` })),
    ...item.materiais.filter((m) => !ativos.has(m.materialId)).map((m) => ({ valor: m.materialId, rotulo: `${m.material.nome} (inativo)` })),
  ];
  const linhasComposicao = [...item.materiais.map((m) => ({ materialId: m.materialId, quantidade: m.quantidade })), ...Array.from({ length: 3 }, () => ({ materialId: "", quantidade: 1 }))];
  return (
    <>
      <CabecalhoPagina sobretitulo={item.tipo === "SERVICO" ? "Catálogo · Serviço" : "Catálogo · Produto"} titulo={item.nome} acoes={<BotaoLink href={`/estoque?tipo=${item.tipo}`} variante="contorno">Voltar</BotaoLink>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Dados" idTitulo="dados" className="xl:col-span-3">
          <Formulario acao={salvarItem} className="flex flex-col gap-3" rotulo="Dados do item">
            <input type="hidden" name="id" value={item.id} />
            <fieldset disabled={!edita} className="contents">
              <CamposItem i={item} linhas={linhas} tipo={item.tipo} />
              <Selecao rotulo="Situação" nome="ativo" defaultValue={item.ativo ? "sim" : "nao"} opcoes={[{ valor: "sim", rotulo: "Ativo" }, { valor: "nao", rotulo: "Inativo (não aparece em orçamentos)" }]} />
            </fieldset>
            {edita && <div><BotaoEnviar>Salvar</BotaoEnviar></div>}
          </Formulario>
        </Cartao>
        {item.tipo === "SERVICO" && (
          <Cartao titulo="Materiais padrão do serviço" idTitulo="materiais" className="xl:col-span-2">
            <p className="mb-3 text-sm text-texto-suave">Kit baixado do estoque do veículo quando o serviço é executado. Linhas em branco são ignoradas.</p>
            {produtos.length === 0 ? (
              <p className="text-sm">Cadastre produtos para montar o kit.</p>
            ) : (
              <Formulario acao={salvarComposicao} className="flex flex-col gap-2" rotulo="Materiais padrão">
                <input type="hidden" name="id" value={item.id} />
                {linhasComposicao.map((m, n) => (
                  <div key={n} className="grid grid-cols-[1fr_6rem] gap-2">
                    <Selecao rotulo={`Material ${n + 1}`} nome="materialId" idCampo={`material-${n}`} vazio="—" opcoes={opcoesProduto} defaultValue={m.materialId} disabled={!edita} />
                    <div>
                      <label htmlFor={`qtd-${n}`} className="text-sm font-semibold">Qtd.</label>
                      <input id={`qtd-${n}`} name="quantidade" inputMode="decimal" defaultValue={String(m.quantidade).replace(".", ",")} disabled={!edita} className="mt-1 block min-h-11 w-full rounded-xl border border-borda-forte bg-superficie px-3" />
                    </div>
                  </div>
                ))}
                {edita && <div><BotaoEnviar variante="contorno">Salvar materiais</BotaoEnviar></div>}
              </Formulario>
            )}
          </Cartao>
        )}
      </div>
    </>
  );
}
