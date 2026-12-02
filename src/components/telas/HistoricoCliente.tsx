import Link from "next/link";
import { Selo } from "@/components/ui/primitivos";
import type { Contexto } from "@/servicos/contexto";
import { listarOS } from "@/servicos/ordens";
import { dbDaEmpresa } from "@/lib/db";
import { podeAcessarModulo } from "@/lib/permissoes";
import { fmtData } from "@/lib/datas";
import { STATUS_OS, TIPO_OS } from "@/lib/rotulos-os";
import { STATUS_ORC } from "@/lib/rotulos-dominio";

/** OS (com garantia) e orçamentos do cliente, mais recentes primeiro. */
export async function HistoricoCliente({ ctx, clienteId }: { ctx: Contexto; clienteId: string }) {
  const veOS = podeAcessarModulo(ctx.perfis, "ordens-de-servico");
  const [ordens, orcamentos] = await Promise.all([
    veOS ? listarOS(ctx, { clienteId }) : Promise.resolve([]),
    dbDaEmpresa(ctx.empresaId).orcamento.findMany({ where: { clienteId }, orderBy: { criadoEm: "desc" }, take: 20, select: { id: true, numero: true, titulo: true, status: true, criadoEm: true } }),
  ]);
  const agora = new Date();
  if (ordens.length + orcamentos.length === 0) return <p className="text-sm text-texto-suave">Nada ainda.</p>;
  return (
    <ul className="divide-y divide-borda text-sm">
      {ordens.map((o) => (
        <li key={o.id} className="py-2">
          <Link href={`/ordens-de-servico/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:underline">
            <span>OS #{o.numero} · {o.titulo} <span className="text-texto-suave">({TIPO_OS[o.tipo]})</span></span>
            <span className="flex gap-1">
              {o.garantiaAte && o.garantiaAte >= agora && <Selo tom="primaria">Garantia até {fmtData.format(o.garantiaAte)}</Selo>}
              <Selo tom={STATUS_OS[o.status][1]}>{STATUS_OS[o.status][0]}</Selo>
            </span>
          </Link>
        </li>
      ))}
      {orcamentos.map((o) => (
        <li key={o.id} className="py-2">
          <Link href={`/comercial/orcamentos/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:underline">
            <span>Orçamento #{o.numero} · {o.titulo} <span className="text-texto-suave">({fmtData.format(o.criadoEm)})</span></span>
            <Selo tom={STATUS_ORC[o.status][1]}>{STATUS_ORC[o.status][0]}</Selo>
          </Link>
        </li>
      ))}
    </ul>
  );
}
