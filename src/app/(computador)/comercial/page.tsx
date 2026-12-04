import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabecalhoPagina, Cartao, Indicador } from "@/components/ui/primitivos";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { CartaoLead } from "@/components/telas/CartaoLead";
import { FormNovoLead } from "@/components/telas/FormNovoLead";
import { exigirModulo } from "@/lib/sessao";
import { agoraMs } from "@/lib/tempo";
import { temPerfil } from "@/lib/permissoes";
import { listarLeads, redistribuirVencidos } from "@/servicos/leads";
import { listarApoios } from "@/servicos/carteira";
import { listarLinhas } from "@/servicos/configuracao";
import { dbDaEmpresa } from "@/lib/db";
import { Hourglass, MessagesSquare, Users } from "lucide-react";

export const metadata: Metadata = { title: "Comercial" };

export default async function MinhaFila() {
  const ctx = await exigirModulo("comercial");
  if (!temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "VENDEDOR_INTERNO")) redirect(temPerfil(ctx.perfis, "VENDEDOR_EXTERNO") ? "/vendedor" : "/comercial/metas");
  await redistribuirVencidos(ctx.empresaId);
  const agora = agoraMs();
  const [leads, linhas, apoios] = await Promise.all([
    listarLeads({ ...ctx, perfis: ctx.perfis.filter((p) => p === "VENDEDOR_INTERNO") }, { status: ["NOVO", "EM_ATENDIMENTO"] }),
    listarLinhas(ctx, { soAtivas: true }),
    listarApoios(ctx),
  ]);
  const nomeLinha = Object.fromEntries(linhas.map((l) => [l.id, l.nome]));
  const meus = leads.filter((l) => l.responsavelId === ctx.usuarioId);
  const novos = meus.filter((l) => l.status === "NOVO");
  const apoiados = apoios.filter((a) => a.internoId === ctx.usuarioId);
  const carteiras = await Promise.all(
    apoiados.map(async (a) => ({
      ...a.externo,
      clientes: await dbDaEmpresa(ctx.empresaId).cliente.count({ where: { donoId: a.externoId, ativo: true } }),
    })),
  );
  return (
    <>
      <CabecalhoPagina sobretitulo={`Comercial · ${ctx.nome}`} titulo="Minha fila" />
      <AbasComercial atual="/comercial" perfis={ctx.perfis} />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador icone={Hourglass} rotulo="Aguardando resposta" valor={String(novos.length)} detalhe="Sem resposta no prazo, o lead é repassado ao próximo vendedor" tom={novos.length ? "destaque" : undefined} />
        <Indicador icone={MessagesSquare} rotulo="Em atendimento" valor={String(meus.length - novos.length)} detalhe="Converter em cliente ou marcar perda" />
        <Indicador icone={Users} rotulo="Carteiras que apoio" valor={String(carteiras.length)} detalhe={carteiras.map((c) => c.nome).join(", ") || "Nenhuma"} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Leads" idTitulo="fila" className="xl:col-span-3">
          {meus.length === 0 ? (
            <p className="text-texto-suave">Nenhum lead atribuído a você no momento.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {meus.map((l) => <CartaoLead key={l.id} l={{ ...l, linha: l.linhaId ? nomeLinha[l.linhaId] : null }} agora={agora} />)}
            </ul>
          )}
        </Cartao>
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
          <Cartao titulo="Novo lead" idTitulo="novo"><FormNovoLead linhas={linhas} /></Cartao>
          {carteiras.length > 0 && (
            <Cartao titulo="Carteiras que apoio" idTitulo="carteiras">
              <ul className="flex flex-col gap-2">
                {carteiras.map((c) => (
                  <li key={c.id} className="rounded-xl bg-fundo p-3">
                    <p className="font-semibold">{c.nome} <span className="font-normal text-texto-suave">· externo{c.regiao ? ` · ${c.regiao}` : ""}</span></p>
                    <p className="numeros mt-1 text-sm text-texto-suave">{c.clientes} clientes ativos</p>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
