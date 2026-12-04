import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasPatrimonio } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { listarBens } from "@/servicos/patrimonio";
import { formatarCentavos } from "@/lib/dinheiro";
import { novoBem } from "./acoes";

export const metadata: Metadata = { title: "Patrimônio" };

export default async function Patrimonio() {
  const ctx = await exigirModulo("patrimonio");
  const [bens, usuarios] = await Promise.all([listarBens(ctx), dbDaEmpresa(ctx.empresaId).usuario.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } })]);
  const nome = Object.fromEntries(usuarios.map((u) => [u.id, u.nome]));
  const ativos = bens.filter((b) => b.situacao !== "BAIXADO");
  const pendentes = bens.filter((b) => b.situacao === "BAIXA_SOLICITADA").length;
  return (
    <>
      <CabecalhoPagina sobretitulo="Operação de campo" titulo="Patrimônio" />
      <AbasPatrimonio atual="/patrimonio" />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Bens ativos" valor={String(ativos.length)} detalhe="Sem os baixados" />
        <Indicador rotulo="Valor de aquisição" valor={formatarCentavos(ativos.reduce((s, b) => s + (b.valorAquisicaoCentavos ?? 0), 0))} detalhe="Referência gerencial" />
        <Indicador rotulo="Baixas aguardando a diretoria" valor={String(pendentes)} detalhe="Aprovação exclusiva da diretoria" tom={pendentes ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Bens" idTitulo="bens" className="xl:col-span-3">
          {bens.length === 0 ? <p className="text-texto-suave">Nenhum bem cadastrado.</p> : (
            <ul className="divide-y divide-borda">
              {bens.map((b) => (
                <li key={b.id}>
                  <Link href={`/patrimonio/${b.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                    <span className="min-w-0">
                      <span className="block font-semibold">{b.nome} <span className="font-mono text-sm text-texto-suave">{b.codigo}</span></span>
                      <span className="block text-sm text-texto-suave">{[b.categoria, b.local, b.responsavelId && `com ${nome[b.responsavelId] ?? "—"}`].filter(Boolean).join(" · ") || "Sem local"}</span>
                    </span>
                    {b.situacao === "BAIXA_SOLICITADA" && <Selo tom="destaque">Baixa em análise</Selo>}
                    {b.situacao === "BAIXADO" && <Selo>Baixado</Selo>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Cadastrar bem" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoBem} className="grid grid-cols-2 gap-3" rotulo="Cadastrar bem">
            <div className="col-span-2"><Campo rotulo="Nome" nome="nome" placeholder="Notebook do escritório" /></div>
            <Campo rotulo="Categoria" nome="categoria" placeholder="Informática" />
            <Campo rotulo="Local" nome="local" placeholder="Escritório" />
            <Selecao rotulo="Responsável" nome="responsavelId" opcoes={[{ valor: "", rotulo: "Ninguém" }, ...usuarios.map((u) => ({ valor: u.id, rotulo: u.nome }))]} />
            <Campo rotulo="Valor de aquisição (R$)" nome="valor" nomeErro="valorAquisicaoCentavos" inputMode="decimal" />
            <Campo rotulo="Data de aquisição" nome="dataAquisicao" type="date" />
            <div className="flex items-end"><BotaoEnviar>Cadastrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
