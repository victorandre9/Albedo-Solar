import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { CartaoLead } from "@/components/telas/CartaoLead";
import { exigirModulo } from "@/lib/sessao";
import { agoraMs } from "@/lib/tempo";
import { temPerfil } from "@/lib/permissoes";
import { listarLeads, redistribuirVencidos } from "@/servicos/leads";
import { listarLinhas } from "@/servicos/configuracao";

export const metadata: Metadata = { title: "Todos os leads" };

export default async function TodosLeads() {
  const ctx = await exigirModulo("comercial");
  if (!temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL")) notFound();
  await redistribuirVencidos(ctx.empresaId);
  const agora = agoraMs();
  const [abertos, linhas] = await Promise.all([listarLeads(ctx, { status: ["NOVO", "EM_ATENDIMENTO"] }), listarLinhas(ctx)]);
  const nomeLinha = Object.fromEntries(linhas.map((l) => [l.id, l.nome]));
  return (
    <>
      <CabecalhoPagina sobretitulo="Comercial" titulo="Todos os leads" />
      <AbasComercial atual="/comercial/leads" perfis={ctx.perfis} />
      <Cartao titulo={`Abertos (${abertos.length})`} idTitulo="abertos">
        {abertos.length === 0 ? <p className="text-texto-suave">Nenhum lead aberto.</p> : (
          <ul className="flex flex-col gap-2.5">
            {abertos.map((l) => <CartaoLead key={l.id} l={{ ...l, linha: l.linhaId ? nomeLinha[l.linhaId] : null }} agora={agora} mostrarResponsavel />)}
          </ul>
        )}
      </Cartao>
    </>
  );
}
