import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasLaudos } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { carteiraVencimentos, rotuloLaudo } from "@/servicos/laudos";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { linkWhatsapp } from "@/lib/telefone";
import { agoraMs } from "@/lib/tempo";
import { podeAcessarModulo, temPerfil } from "@/lib/permissoes";
import { acaoLaudo } from "../acoes";

export const metadata: Metadata = { title: "Carteira de vencimentos" };

type Item = Awaited<ReturnType<typeof carteiraVencimentos>>["ate30"][number];

function Lista({ itens, podeGerar, veComercial }: { itens: Item[]; podeGerar: boolean; veComercial: boolean }) {
  if (itens.length === 0) return <p className="text-texto-suave">Nada nesta faixa.</p>;
  return (
    <ul className="divide-y divide-borda">
      {itens.map((l) => {
        const wa = linkWhatsapp(l.cliente?.telefone);
        return (
          <li key={l.id} className="flex flex-col gap-2 py-3">
            <Link href={`/laudos/${l.id}`} className="min-w-0 underline-offset-2 hover:underline">
              <span className="block font-semibold">{l.cliente?.nome} · {rotuloLaudo(l.tipo)}</span>
              <span className="block text-sm text-texto-suave">Vence {fmtData.format(l.validoAte!)} ({l.dias < 0 ? `venceu há ${-l.dias} d` : `em ${l.dias} d`}) · {formatarCentavos(l.valorCentavos)}</span>
            </Link>
            <span className="flex flex-wrap items-center gap-2">
              {l.proposta ? (veComercial ? <Link href={`/comercial/orcamentos/${l.proposta.id}`}><Selo tom="primaria">Proposta nº {l.proposta.numero} · {l.proposta.status.toLowerCase()}</Selo></Link> : <Selo tom="primaria">Proposta nº {l.proposta.numero} · {l.proposta.status.toLowerCase()}</Selo>) : podeGerar && (
                <Formulario acao={acaoLaudo} rotulo={`Gerar renovação do laudo ${l.numero}`}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="acao" value="renovar" /><BotaoEnviar variante="contorno">Gerar proposta de renovação</BotaoEnviar></Formulario>
              )}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-borda-forte px-3 text-sm font-semibold">WhatsApp</a>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Vencimentos() {
  const ctx = await exigirModulo("laudos");
  const c = await carteiraVencimentos(ctx, new Date(agoraMs()));
  const podeGerar = temPerfil(ctx.perfis, "DONO", "ENGENHEIRO", "GESTOR_COMERCIAL");
  const veComercial = podeAcessarModulo(ctx.perfis, "comercial");
  return (
    <>
      <CabecalhoPagina sobretitulo="Venda recorrente" titulo="Carteira de vencimentos" />
      <AbasLaudos atual="/laudos/vencimentos" />
      <section aria-label="Resumo" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Vencidos (90 d)" valor={String(c.vencidos.length)} detalhe="Sem renovação" tom={c.vencidos.length ? "destaque" : undefined} />
        <Indicador rotulo="Vencem em 30 dias" valor={String(c.ate30.length)} detalhe="Ligar agora" tom={c.ate30.length ? "destaque" : undefined} />
        <Indicador rotulo="Em 31 a 90 dias" valor={String(c.ate60.length + c.ate90.length)} detalhe="Planejar visita" />
        <Indicador rotulo="Receita de renovação" valor={formatarCentavos(c.valorEmRisco)} detalhe="Soma dos laudos na carteira" />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Vencidos" idTitulo="vencidos"><Lista itens={c.vencidos} podeGerar={podeGerar} veComercial={veComercial} /></Cartao>
        <Cartao titulo="Até 30 dias" idTitulo="ate30"><Lista itens={c.ate30} podeGerar={podeGerar} veComercial={veComercial} /></Cartao>
        <Cartao titulo="31 a 60 dias" idTitulo="ate60"><Lista itens={c.ate60} podeGerar={podeGerar} veComercial={veComercial} /></Cartao>
        <Cartao titulo="61 a 90 dias" idTitulo="ate90"><Lista itens={c.ate90} podeGerar={podeGerar} veComercial={veComercial} /></Cartao>
      </div>
    </>
  );
}
