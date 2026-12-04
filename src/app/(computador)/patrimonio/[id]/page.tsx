import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { obterBem } from "@/servicos/patrimonio";
import { ErroDominio } from "@/servicos/erros";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, fmtHora } from "@/lib/datas";
import { acaoBem } from "../acoes";

export const metadata: Metadata = { title: "Bem" };

const TIPO: Record<string, string> = { CADASTRO: "Cadastro", TRANSFERENCIA: "Transferência", MANUTENCAO: "Manutenção", BAIXA_SOLICITADA: "Baixa solicitada", BAIXA_APROVADA: "Baixa aprovada", BAIXA_RECUSADA: "Baixa recusada" };

export default async function Bem({ params }: PageProps<"/patrimonio/[id]">) {
  const ctx = await exigirModulo("patrimonio");
  const { id } = await params;
  const b = await obterBem(ctx, id).catch((e) => { if (e instanceof ErroDominio) notFound(); throw e; });
  const usuarios = await dbDaEmpresa(ctx.empresaId).usuario.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } });
  const dono = ctx.perfis.includes("DONO");
  const oculto = (acao: string) => <><input type="hidden" name="id" value={b.id} /><input type="hidden" name="acao" value={acao} /></>;
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Patrimônio · <span className="font-mono">{b.codigo}</span> {b.situacao === "BAIXA_SOLICITADA" && <Selo tom="destaque">Baixa em análise</Selo>}{b.situacao === "BAIXADO" && <Selo>Baixado</Selo>}</>}
        titulo={b.nome} acoes={<BotaoLink href="/patrimonio" variante="contorno">Voltar</BotaoLink>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Dados" idTitulo="dados">
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <dt className="text-texto-suave">Categoria</dt><dd>{b.categoria ?? "—"}</dd>
            <dt className="text-texto-suave">Local</dt><dd>{b.local ?? "—"}</dd>
            <dt className="text-texto-suave">Responsável</dt><dd>{b.responsavelId ? b.nomes[b.responsavelId] : "—"}</dd>
            <dt className="text-texto-suave">Aquisição</dt><dd>{b.valorAquisicaoCentavos != null ? formatarCentavos(b.valorAquisicaoCentavos) : "—"}{b.dataAquisicao && ` em ${fmtData.format(b.dataAquisicao)}`}</dd>
          </dl>
          {b.situacao === "BAIXA_SOLICITADA" && dono && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Formulario acao={acaoBem} rotulo="Aprovar baixa">{oculto("aprovar")}<BotaoEnviar>Aprovar baixa</BotaoEnviar></Formulario>
              <Formulario acao={acaoBem} rotulo="Recusar baixa">{oculto("recusar")}<BotaoEnviar variante="contorno">Recusar</BotaoEnviar></Formulario>
            </div>
          )}
          {b.situacao === "BAIXA_SOLICITADA" && !dono && <p className="mt-4 text-sm text-texto-suave">Aguardando aprovação da diretoria.</p>}
        </Cartao>
        <Cartao titulo="Histórico" idTitulo="historico">
          <ol className="divide-y divide-borda text-sm">
            {[...b.eventos].reverse().map((e) => (
              <li key={e.id} className="py-2">
                <p className="flex flex-wrap justify-between gap-2"><strong>{TIPO[e.tipo] ?? e.tipo}</strong><span className="text-texto-suave">{fmtData.format(e.em)} {fmtHora.format(e.em)} · {b.nomes[e.usuarioId]}</span></p>
                <p>{e.detalhe}{e.valorCentavos != null && ` · ${formatarCentavos(e.valorCentavos)}`}</p>
              </li>
            ))}
          </ol>
        </Cartao>
        {b.situacao === "ATIVO" && (
          <>
            <Cartao titulo="Transferir" idTitulo="transferir">
              <Formulario acao={acaoBem} className="grid grid-cols-2 gap-3" rotulo="Transferir bem">
                {oculto("transferir")}
                <Selecao rotulo="Novo responsável" nome="responsavelId" opcoes={[{ valor: "", rotulo: "Ninguém" }, ...usuarios.map((u) => ({ valor: u.id, rotulo: u.nome }))]} defaultValue={b.responsavelId ?? ""} />
                <Campo rotulo="Local" nome="local" defaultValue={b.local ?? ""} />
                <div className="col-span-2"><Campo rotulo="Observação" nome="detalhe" /></div>
                <div><BotaoEnviar variante="contorno">Transferir</BotaoEnviar></div>
              </Formulario>
            </Cartao>
            <Cartao titulo="Manutenção" idTitulo="manutencao">
              <Formulario acao={acaoBem} className="grid grid-cols-2 gap-3" rotulo="Registrar manutenção">
                {oculto("manutencao")}
                <div className="col-span-2"><Campo rotulo="O que foi feito" nome="detalhe" /></div>
                <Campo rotulo="Valor (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" />
                <div className="flex items-end"><BotaoEnviar variante="contorno">Registrar</BotaoEnviar></div>
              </Formulario>
            </Cartao>
            <Cartao titulo="Pedir baixa" idTitulo="baixa" className="xl:col-span-2">
              <Formulario acao={acaoBem} className="grid grid-cols-2 gap-3 lg:grid-cols-4" rotulo="Pedir baixa">
                {oculto("baixa")}
                <Selecao rotulo="Motivo" nome="motivo" opcoes={[{ valor: "VENDA", rotulo: "Venda" }, { valor: "PERDA", rotulo: "Perda ou roubo" }, { valor: "SUCATA", rotulo: "Sucata / sem conserto" }]} />
                <div className="col-span-2"><Campo rotulo="Explique" nome="detalhe" /></div>
                <div className="flex items-end"><BotaoEnviar variante="contorno">Solicitar baixa à diretoria</BotaoEnviar></div>
              </Formulario>
            </Cartao>
          </>
        )}
      </div>
    </>
  );
}
