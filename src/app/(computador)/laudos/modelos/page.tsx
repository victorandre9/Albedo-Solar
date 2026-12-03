import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo, Marcacoes } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasLaudos } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { modeloLaudo, TIPOS_LAUDO, type TipoLaudo } from "@/servicos/laudos";
import { itemModelo } from "./acoes";

export const metadata: Metadata = { title: "Modelos de laudo" };

export default async function Modelos({ searchParams }: PageProps<"/laudos/modelos">) {
  const ctx = await exigirModulo("laudos");
  const sp = await searchParams;
  const tipo = (TIPOS_LAUDO.find((t) => t.valor === sp.tipo)?.valor ?? "SPDA") as TipoLaudo;
  const itens = await modeloLaudo(ctx, tipo);
  return (
    <>
      <CabecalhoPagina sobretitulo="Laudos" titulo="Modelos de checklist" />
      <AbasLaudos atual="/laudos/modelos" />
      <nav aria-label="Tipo de laudo" className="flex flex-wrap gap-2">
        {TIPOS_LAUDO.map((t) => (
          <Link key={t.valor} href={`/laudos/modelos?tipo=${t.valor}`} aria-current={t.valor === tipo ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${t.valor === tipo ? "relevo fundo-primaria-suave text-primaria-texto" : "border border-borda bg-superficie"}`}>{t.rotulo}</Link>
        ))}
      </nav>
      <Cartao titulo="Itens" idTitulo="itens">
        <ul className="flex flex-col gap-3">
          {itens.map((i) => (
            <li key={i.id}>
              <Formulario acao={itemModelo} className="flex flex-wrap items-end gap-2" rotulo={`Item ${i.texto}`}>
                <input type="hidden" name="id" value={i.id} /><input type="hidden" name="tipo" value={tipo} />
                <div className="min-w-64 flex-1"><Campo rotulo="Item" nome="texto" idCampo={`t-${i.id}`} defaultValue={i.texto} /></div>
                <Marcacoes rotulo="Situação" nome="ativo" marcadas={["sim"]} opcoes={[{ valor: "sim", rotulo: "Ativo" }]} />
                <BotaoEnviar variante="contorno">Salvar</BotaoEnviar>
              </Formulario>
            </li>
          ))}
        </ul>
        <Formulario acao={itemModelo} className="mt-4 flex flex-wrap items-end gap-2" rotulo="Novo item">
          <input type="hidden" name="tipo" value={tipo} /><input type="hidden" name="ativo" value="sim" />
          <div className="min-w-64 flex-1"><Campo rotulo="Novo item" nome="texto" idCampo="novo-item" /></div>
          <BotaoEnviar>Incluir</BotaoEnviar>
        </Formulario>
      </Cartao>
    </>
  );
}
