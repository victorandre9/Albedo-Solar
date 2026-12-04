import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { enderecoTexto } from "@/lib/rota";
import { obterContrato, rotuloIntervalo } from "@/servicos/contratos";
import { acaoContrato } from "../acoes";

export const metadata: Metadata = { title: "Contrato" };

const STATUS_OS: Record<string, string> = { AGENDADA: "Agendada", EM_EXECUCAO: "Em execução", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };

export default async function Contrato({ params }: PageProps<"/contratos/[id]">) {
  const ctx = await exigirModulo("contratos");
  const { id } = await params;
  const c = await obterContrato(ctx, id);
  const gere = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL", "FINANCEIRO");
  return (
    <>
      <CabecalhoPagina sobretitulo={<Link href="/contratos" className="underline">Contratos</Link>} titulo={`Contrato nº ${c.numero}: ${c.titulo}`} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Dados" idTitulo="dados" className="xl:col-span-3">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><dt className="text-sm text-texto-suave">Cliente</dt><dd className="font-semibold">{c.cliente?.nome}</dd></div>
            <div><dt className="text-sm text-texto-suave">Situação</dt><dd><Selo tom={c.status === "ATIVO" ? "primaria" : c.status === "SUSPENSO" ? "destaque" : "neutro"}>{c.status === "ATIVO" ? "Ativo" : c.status === "SUSPENSO" ? "Suspenso" : "Encerrado"}</Selo>{c.motivo && <span className="ml-2 text-sm text-texto-suave">{c.motivo}</span>}</dd></div>
            {gere && <div><dt className="text-sm text-texto-suave">Valor</dt><dd className="numeros">{formatarCentavos(c.valorMensalCentavos)} por mês</dd></div>}
            <div><dt className="text-sm text-texto-suave">Visitas</dt><dd>{rotuloIntervalo(c.intervaloMeses)} · {c.duracaoVisitaMin} min</dd></div>
            <div><dt className="text-sm text-texto-suave">Vigência</dt><dd>{fmtData.format(c.inicio)} a {c.fim ? fmtData.format(c.fim) : "indeterminado"}</dd></div>
            <div><dt className="text-sm text-texto-suave">Próxima visita</dt><dd>{c.status === "ATIVO" ? fmtData.format(c.proximaVisita) : "—"}</dd></div>
            <div><dt className="text-sm text-texto-suave">Técnico</dt><dd>{c.tecnico ?? "Definir na agenda"}</dd></div>
            <div><dt className="text-sm text-texto-suave">Local</dt><dd>{c.imovel ? enderecoTexto(c.imovel) : "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-sm text-texto-suave">Escopo de cada visita</dt><dd className="whitespace-pre-line">{c.escopo}</dd></div>
          </dl>
        </Cartao>
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Cartao titulo="Visitas (OS)" idTitulo="visitas">
            {c.ordens.length === 0 ? <p className="text-texto-suave">A OS da visita aparece aqui alguns dias antes da data (prazo configurável).</p> : (
              <ul className="divide-y divide-borda">
                {c.ordens.map((o) => (
                  <li key={o.id}>
                    <Link href={`/ordens-de-servico/${o.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2 hover:bg-fundo">
                      <span>OS {o.numero} · {o.agendadaPara ? fmtData.format(o.agendadaPara) : "sem data"}</span>
                      <Selo tom={o.status === "CONCLUIDA" ? "primaria" : "neutro"}>{STATUS_OS[o.status]}</Selo>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
          {gere && c.status !== "ENCERRADO" && (
            <Cartao titulo="Alterar situação" idTitulo="situacao">
              <Formulario acao={acaoContrato} className="flex flex-col gap-3" rotulo="Alterar situação">
                <input type="hidden" name="id" value={c.id} />
                <Campo rotulo="Motivo" nome="motivo" ajuda="Obrigatório para suspender ou encerrar" />
                <div className="flex flex-wrap gap-2">
                  {c.status === "SUSPENSO" && <BotaoEnviar name="status" value="ATIVO">Reativar</BotaoEnviar>}
                  {c.status === "ATIVO" && <BotaoEnviar name="status" value="SUSPENSO" variante="contorno">Suspender</BotaoEnviar>}
                  <BotaoEnviar name="status" value="ENCERRADO" variante="perigo">Encerrar</BotaoEnviar>
                </div>
              </Formulario>
            </Cartao>
          )}
        </div>
      </div>
    </>
  );
}
