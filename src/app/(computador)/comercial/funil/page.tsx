import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { funil, LINHAS_FUNIL } from "@/servicos/negocios";
import { listarLinhas } from "@/servicos/configuracao";
import { buscarClientes } from "@/servicos/clientes";
import { formatarCentavos } from "@/lib/dinheiro";
import { acaoNegocio, novoNegocio } from "../orcamentos/acoes";

export const metadata: Metadata = { title: "Funil de projetos" };

export default async function Funil({ searchParams }: PageProps<"/comercial/funil">) {
  const ctx = await exigirModulo("comercial");
  const linhas = (await listarLinhas(ctx, { soAtivas: true })).filter((l) => (LINHAS_FUNIL as readonly string[]).includes(l.tipo));
  const pedida = String((await searchParams).linha ?? "");
  const linha = linhas.find((l) => l.id === pedida) ?? linhas[0];
  if (!linha) {
    return (<><CabecalhoPagina sobretitulo="Comercial" titulo="Funil de projetos" /><AbasComercial atual="/comercial/funil" perfis={ctx.perfis} /><Cartao><p>Ative uma linha de projeto (solar, projeto elétrico, padrão CEMIG ou carregador) em Configurações.</p></Cartao></>);
  }
  const [f, clientes] = await Promise.all([funil(ctx, linha.id), buscarClientes(ctx, {})]);
  const total = f.etapas.reduce((t, e) => t + e.valorCentavos, 0);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Comercial · ${formatarCentavos(total)} em aberto`} titulo="Funil de projetos" />
      <AbasComercial atual="/comercial/funil" perfis={ctx.perfis} />
      <nav aria-label="Linha" className="flex flex-wrap gap-2">
        {linhas.map((l) => (
          <Link key={l.id} href={`/comercial/funil?linha=${l.id}`} aria-current={l.id === linha.id ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm ${l.id === linha.id ? "fundo-acao font-semibold text-sobre-acao" : "border border-borda bg-superficie"}`}>{l.nome}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto pb-2" tabIndex={0} role="region" aria-label={`Etapas de ${linha.nome}`}>
        <ol className="flex min-w-max gap-3">
          {f.etapas.map((e) => (
            <li key={e.id} className="w-64 shrink-0 rounded-2xl border border-borda bg-superficie p-3">
              <h2 className="text-sm font-bold">{e.nome}</h2>
              <p className="numeros mb-2 text-xs text-texto-suave">{e.negocios.length} · {formatarCentavos(e.valorCentavos)}</p>
              <ul className="flex flex-col gap-2">
                {e.negocios.map((n) => (
                  <li key={n.id} className="relevo rounded-xl border border-borda p-2.5 text-sm">
                    <p className="font-semibold">{n.titulo}</p>
                    <p className="text-xs text-texto-suave">{n.cliente.nome} · {n.vendedor.nome}</p>
                    <p className="numeros text-xs">{formatarCentavos(n.valorCentavos)}</p>
                    <Formulario acao={acaoNegocio} className="mt-2 flex gap-1" rotulo={`Mover ${n.titulo}`}>
                      <input type="hidden" name="id" value={n.id} /><input type="hidden" name="acao" value="mover" />
                      <label className="sr-only" htmlFor={`mv-${n.id}`}>Mover {n.titulo} para</label>
                      <select id={`mv-${n.id}`} name="etapaId" defaultValue={e.id} className="min-h-11 min-w-0 flex-1 rounded-lg border border-borda-forte bg-superficie px-1 text-xs">
                        {f.etapas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                      </select>
                      <BotaoEnviar variante="contorno" className="px-2 text-xs">Mover</BotaoEnviar>
                    </Formulario>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
      <Cartao titulo="Novo negócio" idTitulo="novo-neg">
        <Formulario acao={novoNegocio} className="grid grid-cols-1 gap-3 sm:grid-cols-4" rotulo="Novo negócio">
          <input type="hidden" name="linhaId" value={linha.id} />
          <div className="sm:col-span-2"><Campo rotulo="Título" nome="titulo" placeholder="Ex.: Solar 8 kWp" /></div>
          <Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} />
          <Campo rotulo="Valor estimado (R$)" nome="valor" inputMode="decimal" />
          <div><BotaoEnviar>Criar na 1ª etapa</BotaoEnviar></div>
        </Formulario>
      </Cartao>
    </>
  );
}
