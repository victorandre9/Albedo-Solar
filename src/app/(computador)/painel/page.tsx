import type { Metadata } from "next";
import { PainelDono } from "@/components/telas/PainelDono";
import { AbasPainel } from "@/components/telas/PainelExecutivo";
import { exigirModulo } from "@/lib/sessao";
import { podeAcessarModulo } from "@/lib/permissoes";
import { hrefDetalhe } from "@/lib/detalhe";
import { acessoDetalhe } from "@/servicos/placar";
import { lerPeriodo, periodoAnterior } from "@/lib/periodo";
import { agoraMs } from "@/lib/tempo";
import { estiloAtual } from "@/lib/tema/empresa";
import { decidaHoje, indicadoresDono, resumoComparavel } from "@/servicos/indicadores";

export const metadata: Metadata = { title: "Painel" };

export default async function Pagina({ searchParams }: PageProps<"/painel">) {
  const ctx = await exigirModulo("painel");
  const agora = new Date(agoraMs());
  const sp = await searchParams;
  // O painel trabalha com atalhos de até ~1 mês (o espelho de ponto limita a 62 dias).
  const p = lerPeriodo({ p: sp.p }, agora);
  const ant = periodoAnterior(p, agora);
  const [dados, decida, anterior, estilo] = await Promise.all([
    indicadoresDono(ctx, p.de, p.ate, agora),
    decidaHoje(ctx, agora),
    // Comparativo é extra: se não der para calcular, a tela segue sem ele (nunca com número inventado).
    ant.ate > ant.de ? resumoComparavel(ctx, ant.de, ant.ate, agora).catch(() => null) : Promise.resolve(null),
    estiloAtual(),
  ]);
  return (
    <PainelDono estilo={estilo} dados={dados} decida={decida} comparativo={anterior && { ...anterior, contra: ant.rotulo }} periodo={p} exportar={podeAcessarModulo(ctx.perfis, "financeiro") ? `/financeiro/exportar?p=${p.chave}` : undefined} abas={<AbasPainel atual="/painel" perfis={ctx.perfis} />}
      pode={(slug) => podeAcessarModulo(ctx.perfis, slug)}
      detalhe={(chave, filtro) => (acessoDetalhe(ctx.perfis, chave) === "tudo" ? hrefDetalhe(chave, `p=${p.chave}`, filtro) : undefined)} />
  );
}
