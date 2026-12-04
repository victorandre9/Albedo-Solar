import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasPainel } from "@/components/telas/PainelExecutivo";
import { FiltroMes, nomeMes } from "@/components/telas/PainelOperacao";
import { centavosParaReais } from "@/lib/dinheiro";
import { lerMes } from "@/lib/datas";
import { exigirModulo } from "@/lib/sessao";
import { agoraMs } from "@/lib/tempo";
import { METAS_GERAIS, metasGerais } from "@/servicos/placar";
import { copiarGerais, salvarMetasGerais } from "./acoes";

export const metadata: Metadata = { title: "Metas da empresa" };

export default async function Pagina({ searchParams }: PageProps<"/painel/metas">) {
  const ctx = await exigirModulo("painel");
  if (!ctx.perfis.includes("DONO")) redirect("/painel");
  const mes = lerMes((await searchParams).mes, new Date(agoraMs()));
  const atuais = await metasGerais(ctx, mes);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Diretoria · ${nomeMes(mes)}`} titulo="Metas da empresa" acoes={<FiltroMes acao="/painel/metas" mes={mes} />} />
      <AbasPainel atual="/painel/metas" perfis={ctx.perfis} />
      <Cartao titulo="Metas gerais do mês" idTitulo="metas-gerais">
        <p className="text-sm text-texto-suave">
          Receita e margem são o mínimo esperado; os tetos são o máximo aceitável. Campo vazio mantém o valor; zero remove a meta.
          Metas de vendedores, técnicos e engenheiros ficam em <Link className="font-semibold text-texto underline" href={`/comercial/metas?mes=${mes}`}>Metas e comissão</Link> e
          nos painéis de <Link className="font-semibold text-texto underline" href={`/ordens-de-servico/desempenho?mes=${mes}`}>operação</Link>.
        </p>
        <Formulario acao={salvarMetasGerais} rotulo="Metas gerais do mês">
          <input type="hidden" name="mes" value={mes} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {METAS_GERAIS.map((g) => {
              const v = atuais[g.chave];
              return (
                <Campo key={g.chave} rotulo={g.rotulo} nome={g.chave} idCampo={`meta-${g.chave}`} ajuda={g.ajuda}
                  inputMode={g.unidade === "PCT" ? "numeric" : "decimal"} placeholder={g.unidade === "PCT" ? "Ex.: 35" : "Ex.: 120.000,00"}
                  defaultValue={v == null ? "" : g.unidade === "PCT" ? String(v) : centavosParaReais(v)} />
              );
            })}
          </div>
          <BotaoEnviar>Salvar metas</BotaoEnviar>
        </Formulario>
        <Formulario acao={copiarGerais}><input type="hidden" name="mes" value={mes} /><BotaoEnviar variante="contorno" className="text-sm">Copiar do mês anterior</BotaoEnviar></Formulario>
      </Cartao>
    </>
  );
}
