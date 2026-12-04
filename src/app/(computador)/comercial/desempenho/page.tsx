import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina } from "@/components/ui/primitivos";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { PainelGestorComercial, PainelVendedor } from "@/components/telas/PainelMetasComercial";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { agoraMs } from "@/lib/tempo";
import { desempenhoVendedor, painelComercial } from "@/servicos/desempenho";
import { placar } from "@/servicos/placar";
import { PlacarArea } from "@/components/telas/PlacarMetas";

export const metadata: Metadata = { title: "Desempenho comercial" };

function mesAtual() {
  return new Date(agoraMs()).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
}
const nomeMes = (m: string) => {
  const t = new Date(`${m}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export default async function Desempenho({ searchParams }: PageProps<"/comercial/desempenho">) {
  const ctx = await exigirModulo("comercial");
  const sp = await searchParams;
  const mes = typeof sp.mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) ? sp.mes : mesAtual();
  const gestao = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL");
  const vendedor = typeof sp.v === "string" && gestao ? sp.v : null;
  const agora = new Date(agoraMs());
  const filtro = (
    <form className="flex items-end gap-2" action="/comercial/desempenho">
      {vendedor && <input type="hidden" name="v" value={vendedor} />}
      <div>
        <label htmlFor="mes" className="text-sm font-semibold">Mês</label>
        <input id="mes" name="mes" type="month" defaultValue={mes} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3" />
      </div>
      <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Ver</button>
    </form>
  );

  if (gestao && !vendedor) {
    const [p, pl] = await Promise.all([painelComercial(ctx, mes, agora), placar(ctx, mes, ["COMERCIAL"], agora)]);
    return (
      <>
        <CabecalhoPagina sobretitulo={`Comercial · ${nomeMes(mes)}`} titulo="Desempenho da equipe" acoes={filtro} />
        <AbasComercial atual="/comercial/desempenho" perfis={ctx.perfis} />
        <PainelGestorComercial p={p} />
        <PlacarArea p={pl} area="COMERCIAL" link={false} />
        <p className="text-sm text-texto-suave">As metas são definidas em <Link className="font-semibold underline" href={`/comercial/metas?mes=${mes}`}>Metas e comissão</Link>.</p>
      </>
    );
  }

  const d = await desempenhoVendedor(ctx, mes, vendedor ?? ctx.usuarioId, agora);
  return (
    <>
      <CabecalhoPagina sobretitulo={`Comercial · ${nomeMes(mes)}`} titulo={vendedor ? `Desempenho de ${d.nome}` : "Meu desempenho"} acoes={filtro} />
      <AbasComercial atual="/comercial/desempenho" perfis={ctx.perfis} />
      {vendedor && <p><Link className="font-semibold underline" href={`/comercial/desempenho?mes=${mes}`}>← Voltar para a equipe</Link></p>}
      <PainelVendedor d={d} dias={d.dias} mes={mes} />
    </>
  );
}
