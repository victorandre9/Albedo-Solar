import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Marca } from "@/components/layout/Marca";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { Selo } from "@/components/ui/primitivos";
import { verPropostaPublica } from "@/servicos/orcamentos";
import { formatarCentavos } from "@/lib/dinheiro";
import { criarTema, TEMA_GREENSOL, temaParaVariaveisCss } from "@/lib/tema/tema";
import { lerTemaBase } from "@/lib/tema/validacao";
import { respostaProposta } from "./acoes";
import { formatarKwp } from "@/lib/formato";

export const metadata: Metadata = { title: "Proposta", robots: { index: false, follow: false } };

const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

/** Página pública que o cliente final abre pelo link. Mostra só preços de venda. */
export default async function Proposta({ params }: PageProps<"/proposta/[token]">) {
  const { token } = await params;
  const p = await verPropostaPublica(token);
  if (!p) notFound();
  let tema = TEMA_GREENSOL;
  try {
    if (p.temaEmpresa) tema = criarTema(lerTemaBase(p.temaEmpresa));
  } catch {
    tema = TEMA_GREENSOL;
  }
  const aberta = p.status === "ENVIADO" && !p.vencido;
  return (
    <main style={temaParaVariaveisCss(tema) as CSSProperties} className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-5 px-4 py-8">
      <Marca marca={tema.marca} />
      <header>
        <p className="text-sm text-texto-suave">Proposta #{p.numero} para {p.cliente}</p>
        <h1 className="mt-1 text-3xl font-extrabold">{p.titulo}</h1>
        {p.validoAte && <p className="mt-1 text-sm text-texto-suave">Válida até {data.format(p.validoAte)} · vendedor: {p.vendedor}</p>}
        {p.observacoes && <p className="mt-3 whitespace-pre-line">{p.observacoes}</p>}
      </header>
      {p.status === "APROVADO" && <p role="status" className="rounded-xl fundo-primaria-suave p-4 font-semibold text-primaria-texto">Proposta aprovada. Obrigado! A equipe vai entrar em contato.</p>}
      {p.status === "RECUSADO" && <p className="rounded-xl bg-fundo p-4">Esta proposta foi recusada.</p>}
      {p.status === "CANCELADO" && <p className="rounded-xl bg-fundo p-4">Esta proposta foi cancelada.</p>}
      {p.status === "ENVIADO" && p.vencido && <p className="rounded-xl fundo-destaque-suave p-4 text-destaque-texto">A validade desta proposta venceu. Fale com {p.vendedor} para uma atualização.</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {p.opcoes.map((op) => (
          <section key={op.id} aria-labelledby={`t-${op.id}`} className={`relevo flex flex-col rounded-2xl border bg-superficie p-5 ${op.nivel === "RECOMENDADA" ? "border-2 border-primaria" : "border-borda"}`}>
            <div className="flex items-center justify-between gap-2">
              <h2 id={`t-${op.id}`} className="text-xl font-bold">{op.nome}</h2>
              {op.potenciaKwp != null && <p className="text-sm font-semibold">Sistema de {formatarKwp(op.potenciaKwp)}</p>}
              {op.nivel === "RECOMENDADA" && <Selo tom="primaria">Recomendada</Selo>}
              {op.id === p.opcaoAprovadaId && <Selo tom="primaria">Escolhida</Selo>}
            </div>
            {op.descricao && <p className="mt-1 text-sm text-texto-suave">{op.descricao}</p>}
            <ul className="mt-3 flex flex-1 flex-col gap-1 text-sm">
              {op.itens.map((i, n) => <li key={n}>{i.quantidade.toLocaleString("pt-BR")} × {i.descricao}</li>)}
            </ul>
            <p className="numeros mt-4 font-titulo text-3xl font-extrabold">{formatarCentavos(op.totalCentavos)}</p>
            {aberta && (
              <Formulario acao={respostaProposta} className="mt-3 flex flex-col gap-2" rotulo={`Aprovar ${op.nome}`}>
                <input type="hidden" name="token" value={token} />
                <input type="hidden" name="opcaoId" value={op.id} />
                <Campo rotulo="Seu nome" nome="nome" idCampo={`nome-${op.id}`} autoComplete="name" required />
                <BotaoEnviar className="w-full">Aprovar {op.nome}</BotaoEnviar>
              </Formulario>
            )}
          </section>
        ))}
      </div>
      {aberta && (
        <details className="rounded-2xl border border-borda bg-superficie p-4">
          <summary className="min-h-11 cursor-pointer font-semibold">Recusar todas as opções</summary>
          <Formulario acao={respostaProposta} className="mt-3 flex flex-col gap-2" rotulo="Recusar proposta">
            <input type="hidden" name="token" value={token} />
            <input type="hidden" name="acao" value="recusar" />
            <Campo rotulo="Informe o motivo (opcional)" nome="motivo" />
            <div><BotaoEnviar variante="contorno">Recusar proposta</BotaoEnviar></div>
          </Formulario>
        </details>
      )}
      <p className="text-xs text-texto-suave">{p.empresa} · Valores de serviço; a nota fiscal é emitida pelo sistema da empresa.</p>
    </main>
  );
}
