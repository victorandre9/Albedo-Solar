import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { temPerfil } from "@/lib/permissoes";
import { ORIGEM } from "@/lib/rotulos-dominio";
import { formatarTelefone, linkWhatsapp } from "@/lib/telefone";
import { listarEquipe } from "@/servicos/usuarios";
import { acaoLead } from "../../acoes";

export const metadata: Metadata = { title: "Lead" };

const EVENTO = { CRIADO: "Criado", ATRIBUIDO: "Atribuído", REPASSADO: "Repassado", RESPONDIDO: "Respondido", CONVERTIDO: "Convertido em cliente", PERDIDO: "Perdido" };
const hora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

export default async function Lead({ params }: PageProps<"/comercial/leads/[id]">) {
  const ctx = await exigirModulo("comercial");
  const { id } = await params;
  const gestao = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "ATENDENTE");
  const l = await dbDaEmpresa(ctx.empresaId).lead.findFirst({
    where: { id, ...(gestao ? {} : { responsavelId: ctx.usuarioId }) },
    include: { responsavel: { select: { nome: true } }, eventos: { orderBy: { criadoEm: "asc" } }, cliente: { select: { id: true, nome: true } } },
  });
  if (!l) notFound();
  const equipe = await listarEquipe(ctx);
  const vendedores = equipe.filter((u) => u.perfis.some((p) => p === "VENDEDOR_INTERNO" || p === "VENDEDOR_EXTERNO" || p === "GESTOR_COMERCIAL"));
  const nomes = Object.fromEntries(equipe.map((u) => [u.id, u.nome]));
  const aberto = l.status === "NOVO" || l.status === "EM_ATENDIMENTO";
  const zap = linkWhatsapp(l.whatsapp);
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Lead · {ORIGEM[l.origem]} <Selo>{l.status}</Selo></>}
        titulo={l.nome}
        acoes={<>{zap && <BotaoLink href={zap} variante="contorno">WhatsApp</BotaoLink>}<BotaoLink href="/comercial" variante="contorno">Voltar</BotaoLink></>}
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Cartao titulo="Dados" idTitulo="dados">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-texto-suave">Responsável</dt><dd>{l.responsavel?.nome ?? "—"}</dd>
            {l.whatsapp && <><dt className="text-texto-suave">WhatsApp</dt><dd>{formatarTelefone(l.whatsapp)}</dd></>}
            {l.telefone && <><dt className="text-texto-suave">Telefone</dt><dd>{formatarTelefone(l.telefone)}</dd></>}
            {l.bairro && <><dt className="text-texto-suave">Bairro</dt><dd>{l.bairro}</dd></>}
            {l.mensagem && <><dt className="text-texto-suave">Pedido</dt><dd>{l.mensagem}</dd></>}
            {l.motivoPerda && <><dt className="text-texto-suave">Motivo da perda</dt><dd>{l.motivoPerda}</dd></>}
            {l.cliente && <><dt className="text-texto-suave">Cliente</dt><dd><Link className="underline" href={`/clientes/${l.cliente.id}`}>{l.cliente.nome}</Link></dd></>}
          </dl>
          <h3 className="mt-5 mb-2 font-bold">Histórico</h3>
          <ol className="flex flex-col gap-1 text-sm">
            {l.eventos.map((e) => (
              <li key={e.id}><span className="numeros text-texto-suave">{hora.format(e.criadoEm)}</span> · {EVENTO[e.tipo]}{e.usuarioId && nomes[e.usuarioId] ? ` · ${nomes[e.usuarioId]}` : ""}{e.detalhe ? ` · ${e.detalhe}` : ""}</li>
            ))}
          </ol>
        </Cartao>
        {aberto && (
          <div className="flex flex-col gap-4">
            <Cartao titulo="Converter em cliente" idTitulo="converter">
              <Formulario acao={acaoLead} className="flex flex-col gap-3" rotulo="Converter em cliente">
                <input type="hidden" name="id" value={l.id} /><input type="hidden" name="acao" value="converter" />
                {temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL") ? (
                  <Selecao rotulo="Responsável pela carteira" nome="donoId" idCampo="conv-dono" vazio="Definir depois" opcoes={vendedores.map((v) => ({ valor: v.id, rotulo: v.nome }))} defaultValue={l.responsavelId ?? ""} ajuda="Recebe a comissão das vendas deste cliente." />
                ) : (
                  <p className="text-sm text-texto-suave">O cliente entra na carteira de {l.responsavel?.nome ?? "quem atendeu"}. Para alterar o responsável, solicite à gestão.</p>
                )}
                <div><BotaoEnviar>Converter</BotaoEnviar></div>
              </Formulario>
            </Cartao>
            <Cartao titulo="Transferir para outro vendedor" idTitulo="passar">
              <Formulario acao={acaoLead} className="flex flex-col gap-3" rotulo="Passar lead">
                <input type="hidden" name="id" value={l.id} /><input type="hidden" name="acao" value="passar" />
                <Selecao rotulo="Para quem" nome="paraId" idCampo="passar-para" vazio="Próximo da regra de distribuição" opcoes={vendedores.filter((v) => v.id !== l.responsavelId).map((v) => ({ valor: v.id, rotulo: v.nome }))} />
                <div><BotaoEnviar variante="contorno">Passar</BotaoEnviar></div>
              </Formulario>
            </Cartao>
            <Cartao titulo="Marcar como perdido" idTitulo="perder">
              <Formulario acao={acaoLead} className="flex flex-col gap-3" rotulo="Marcar lead como perdido">
                <input type="hidden" name="id" value={l.id} /><input type="hidden" name="acao" value="perder" />
                <Campo rotulo="Motivo" nome="motivo" idCampo="perder-motivo" nomeErro="_" placeholder="Preço, sumiu, fechou com outro…" />
                <div><BotaoEnviar variante="perigo">Marcar perdido</BotaoEnviar></div>
              </Formulario>
            </Cartao>
          </div>
        )}
      </div>
    </>
  );
}
