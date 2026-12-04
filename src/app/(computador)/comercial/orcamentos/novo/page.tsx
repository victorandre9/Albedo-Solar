import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { buscarClientes, obterCliente } from "@/servicos/clientes";
import { listarItens } from "@/servicos/catalogo";
import { listarLinhas } from "@/servicos/configuracao";
import { formatarCentavos } from "@/lib/dinheiro";
import { novoOrcamento } from "../acoes";

export const metadata: Metadata = { title: "Novo orçamento" };

const NIVEIS = [
  { nivel: "BASICA", nome: "Básica", dica: "Solução essencial para o problema." },
  { nivel: "RECOMENDADA", nome: "Recomendada", dica: "Opção recomendada pela equipe." },
  { nivel: "COMPLETA", nome: "Completa", dica: "Inclui melhorias e prevenção." },
] as const;

export default async function NovoOrcamento({ searchParams }: PageProps<"/comercial/orcamentos/novo">) {
  const ctx = await exigirModulo("comercial");
  const sp = await searchParams;
  const clienteId = typeof sp.clienteId === "string" ? sp.clienteId : "";
  const q = typeof sp.q === "string" ? sp.q : "";
  if (!clienteId) {
    const r = await buscarClientes(ctx, { q });
    return (
      <>
        <CabecalhoPagina sobretitulo="Orçamentos" titulo="Novo orçamento" />
        <AbasComercial atual="/comercial/orcamentos" perfis={ctx.perfis} />
        <Cartao titulo="1. Escolha o cliente" idTitulo="cliente">
          <form action="/comercial/orcamentos/novo" className="mb-3 flex gap-2" role="search">
            <label htmlFor="q" className="sr-only">Buscar cliente</label>
            <input id="q" name="q" defaultValue={q} placeholder="Nome, telefone ou bairro" className="min-h-11 min-w-0 flex-1 rounded-xl border border-borda-forte bg-superficie px-3" />
            <button className="min-h-11 rounded-xl border border-borda-forte px-4 font-semibold">Buscar</button>
          </form>
          <ul className="divide-y divide-borda">
            {r.itens.map((c) => (
              <li key={c.id}><Link href={`/comercial/orcamentos/novo?clienteId=${c.id}`} className="flex min-h-11 items-center py-2 font-semibold hover:underline">{c.nome}</Link></li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-texto-suave">Cliente novo? <Link className="underline" href="/clientes/novo">Cadastre primeiro</Link>.</p>
        </Cartao>
      </>
    );
  }
  const [cliente, linhas, itens] = await Promise.all([obterCliente(ctx, clienteId), listarLinhas(ctx, { soAtivas: true }), listarItens(ctx, { soAtivos: true })]);
  const opItens = itens.map((i) => ({ valor: i.id, rotulo: `${i.tipo === "SERVICO" ? "Serviço" : "Produto"}: ${i.nome} · ${formatarCentavos(i.precoCentavos)}/${i.unidade}` }));
  return (
    <>
      <CabecalhoPagina sobretitulo={`Orçamento para ${cliente.nome}`} titulo="Novo orçamento" acoes={<BotaoLink href="/comercial/orcamentos/novo" variante="contorno">Trocar cliente</BotaoLink>} />
      <Formulario acao={novoOrcamento} className="flex flex-col gap-4" rotulo="Novo orçamento">
        <input type="hidden" name="clienteId" value={cliente.id} />
        <Cartao titulo="Dados" idTitulo="dados">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <div className="sm:col-span-3"><Campo rotulo="Título" nome="titulo" required placeholder="Ex.: Troca de quadro e disjuntores" /></div>
            <div className="sm:col-span-2"><Selecao rotulo="Linha de serviço" nome="linhaId" vazio="—" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} /></div>
            <div className="sm:col-span-1"><Campo rotulo="Validade (dias)" nome="validadeDias" type="number" min={1} defaultValue={15} /></div>
            <div className="sm:col-span-3"><Selecao rotulo="Imóvel" nome="imovelId" vazio="—" opcoes={cliente.imoveis.map((i) => ({ valor: i.id, rotulo: `${i.logradouro}${i.numero ? `, ${i.numero}` : ""} · ${i.bairro}` }))} /></div>
            <div className="sm:col-span-3"><AreaTexto rotulo="Observações para o cliente" nome="observacoes" rows={2} /></div>
          </div>
        </Cartao>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {NIVEIS.map((n) => (
            <Cartao key={n.nivel} titulo={n.nome} idTitulo={`op-${n.nivel}`}>
              <p className="mb-3 text-sm text-texto-suave">{n.dica} Deixe em branco para não oferecer esta opção.</p>
              <div className="flex flex-col gap-3">
                <Campo rotulo="Nome da opção" nome={`op.${n.nivel}.nome`} defaultValue={n.nome} />
                <Campo rotulo="Potência do sistema (kWp)" nome={`op.${n.nivel}.kwp`} idCampo={`op-${n.nivel}-kwp`} inputMode="decimal" ajuda="Só para energia solar. Ex.: 5,5" />
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="grid grid-cols-[1fr_4.5rem] gap-2">
                    <Selecao rotulo={`Item ${i + 1}`} nome={`op.${n.nivel}.item`} idCampo={`op-${n.nivel}-item-${i}`} vazio="—" opcoes={opItens} />
                    <Campo rotulo="Qtd." nome={`op.${n.nivel}.qtd`} idCampo={`op-${n.nivel}-qtd-${i}`} inputMode="decimal" defaultValue="1" />
                  </div>
                ))}
                <fieldset className="rounded-xl border border-borda p-3">
                  <legend className="px-1 text-sm font-semibold">Item avulso</legend>
                  <Campo rotulo="Descrição" nome={`op.${n.nivel}.avulsoDesc`} idCampo={`op-${n.nivel}-ad`} />
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Campo rotulo="Preço (R$)" nome={`op.${n.nivel}.avulsoPreco`} idCampo={`op-${n.nivel}-ap`} inputMode="decimal" />
                    <Campo rotulo="Qtd." nome={`op.${n.nivel}.avulsoQtd`} idCampo={`op-${n.nivel}-aq`} inputMode="decimal" defaultValue="1" />
                  </div>
                </fieldset>
              </div>
            </Cartao>
          ))}
        </div>
        <div><BotaoEnviar>Salvar orçamento</BotaoEnviar></div>
      </Formulario>
    </>
  );
}
