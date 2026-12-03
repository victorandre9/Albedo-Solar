import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirModulo } from "@/lib/sessao";
import { obterLaudo, rotuloLaudo } from "@/servicos/laudos";
import { ErroDominio } from "@/servicos/erros";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";
import { dbDaEmpresa } from "@/lib/db";
import { fmtData } from "@/lib/datas";
import { enderecoTexto } from "@/lib/rota";
import { BotaoImprimir } from "@/components/telas/BotaoImprimir";

export const metadata: Metadata = { title: "Laudo para PDF" };

const CONCLUSAO = { CONFORME: "CONFORME", CONFORME_COM_RESSALVAS: "CONFORME COM RESSALVAS", NAO_CONFORME: "NÃO CONFORME" } as const;
const RES = { OK: "Conforme", NC: "Não conforme", NA: "Não se aplica" } as const;

/** Versão para imprimir/salvar em PDF com a marca da empresa. */
export default async function Imprimir({ params }: PageProps<"/laudos/[id]/imprimir">) {
  const ctx = await exigirModulo("laudos");
  const { id } = await params;
  const [l, tema, empresa] = await Promise.all([
    obterLaudo(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; }),
    temaDaEmpresaAtual(),
    dbDaEmpresa(ctx.empresaId).empresa.findFirst({ select: { nome: true } }),
  ]);
  if (l.status !== "EMITIDO") notFound();
  const nomeInstr = (iid?: string) => {
    const i = l.instrumentos.find((x) => x.id === iid);
    return i ? `${i.nome}${i.numeroSerie ? ` nº ${i.numeroSerie}` : ""}${i.certificado ? ` · cert. ${i.certificado}` : ""}${i.calibracaoValidaAte ? ` · calibrado até ${fmtData.format(i.calibracaoValidaAte)}` : ""}` : "—";
  };
  return (
    <article className="mx-auto w-full max-w-3xl bg-white p-6 text-black print:p-0">
      <div className="mb-4 flex justify-end print:hidden"><BotaoImprimir /></div>
      <header className="flex items-center justify-between gap-4 border-b-2 border-black pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tema.marca.logo} alt={tema.marca.nome} className="h-14 w-auto" />
        <div className="text-right text-sm">
          <p className="font-bold">{empresa?.nome}</p>
          <p>Laudo nº {l.numero} · emitido em {l.emitidoEm && fmtData.format(l.emitidoEm)}</p>
        </div>
      </header>
      <h1 className="mt-4 text-2xl font-bold">Laudo técnico: {rotuloLaudo(l.tipo)}</h1>
      <section className="mt-3 grid grid-cols-2 gap-1 text-sm">
        <p><strong>Cliente:</strong> {l.cliente?.nome}</p>
        <p><strong>Documento:</strong> {l.cliente?.documento ?? "—"}</p>
        <p className="col-span-2"><strong>Local:</strong> {l.imovel ? enderecoTexto(l.imovel) : "—"}</p>
        <p><strong>Data da inspeção:</strong> {fmtData.format(l.dataInspecao)}</p>
        <p><strong>Válido até:</strong> {l.validoAte && fmtData.format(l.validoAte)}</p>
        <p><strong>Responsável técnico:</strong> {l.responsavel}</p>
        <p><strong>ART:</strong> {l.art?.numero ?? "—"}</p>
      </section>
      {l.checklist.length > 0 && (
        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-1 text-lg font-bold">Itens verificados</h2>
          <table className="w-full border-collapse text-sm">
            <tbody>
              {l.checklist.map((c) => (
                <tr key={c.itemId} className="border-b border-gray-400"><td className="py-1 pr-2">{c.texto}{c.obs && <span className="block text-xs">{c.obs}</span>}</td><td className="py-1 text-right whitespace-nowrap">{RES[c.resultado]}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {l.medicoes.length > 0 && (
        <section className="mt-5 break-inside-avoid">
          <h2 className="mb-1 text-lg font-bold">Medições</h2>
          <table className="w-full border-collapse text-sm">
            <thead><tr className="border-b border-black text-left"><th className="py-1">Medição</th><th>Valor</th><th>Instrumento</th></tr></thead>
            <tbody>
              {l.medicoes.map((m, i) => <tr key={i} className="border-b border-gray-400"><td className="py-1 pr-2">{m.descricao}</td><td className="pr-2 whitespace-nowrap">{m.valor} {m.unidade}</td><td className="text-xs">{nomeInstr(m.instrumentoId)}</td></tr>)}
            </tbody>
          </table>
        </section>
      )}
      <section className="mt-5 break-inside-avoid">
        <h2 className="mb-1 text-lg font-bold">Conclusão: {l.conclusao && CONCLUSAO[l.conclusao]}</h2>
        <p className="text-sm whitespace-pre-line">{l.parecer}</p>
        {l.recomendacoes && <><h3 className="mt-3 font-bold">Recomendações</h3><p className="text-sm whitespace-pre-line">{l.recomendacoes}</p></>}
      </section>
      <footer className="mt-16 text-center text-sm">
        <p className="mx-auto w-72 border-t border-black pt-1">{l.responsavel}</p>
        <p>Responsável técnico</p>
      </footer>
    </article>
  );
}
