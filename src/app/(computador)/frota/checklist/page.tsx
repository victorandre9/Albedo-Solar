import type { Metadata } from "next";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasFrota } from "@/components/telas/AbasFrota";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { itensChecklist } from "@/servicos/frota";
import { dbDaEmpresa } from "@/lib/db";
import { itemChecklist } from "../acoes";

export const metadata: Metadata = { title: "Checklist de saída" };

const SN = [{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }];

export default async function Checklist() {
  const ctx = await exigirModulo("frota");
  await itensChecklist(ctx, "VEICULO_SAIDA");
  const itens = await dbDaEmpresa(ctx.empresaId).modeloChecklistItem.findMany({ where: { tipo: "VEICULO_SAIDA" }, orderBy: { ordem: "asc" } });
  const edita = temPerfil(ctx.perfis, "DONO", "ENGENHEIRO");
  return (
    <>
      <CabecalhoPagina sobretitulo="Frota" titulo="Checklist de saída" />
      <AbasFrota atual="/frota/checklist" />
      <Cartao>
        <p className="mb-3 text-sm text-texto-suave">O técnico responde antes de sair. Item <b>crítico</b> reprovado bloqueia o veículo.</p>
        <ul className="flex flex-col gap-2">
          {itens.map((i) => (
            <li key={i.id}>
              <Formulario acao={itemChecklist} className="grid items-end gap-2 sm:grid-cols-[1fr_8rem_8rem_auto]" rotulo={i.texto}>
                <input type="hidden" name="id" value={i.id} />
                <Campo rotulo="Item" nome="texto" idCampo={`t-${i.id}`} defaultValue={i.texto} disabled={!edita} />
                <Selecao rotulo="Crítico" nome="critico" idCampo={`c-${i.id}`} opcoes={SN} defaultValue={i.critico ? "sim" : "nao"} disabled={!edita} />
                <Selecao rotulo="Ativo" nome="ativo" idCampo={`a-${i.id}`} opcoes={SN} defaultValue={i.ativo ? "sim" : "nao"} disabled={!edita} />
                {edita && <BotaoEnviar variante="contorno">Salvar</BotaoEnviar>}
              </Formulario>
            </li>
          ))}
        </ul>
        {edita && (
          <Formulario acao={itemChecklist} className="mt-4 grid items-end gap-2 border-t border-borda pt-4 sm:grid-cols-[1fr_8rem_auto]" rotulo="Novo item">
            <Campo rotulo="Novo item" nome="texto" idCampo="novo-texto" />
            <Selecao rotulo="Crítico" nome="critico" idCampo="novo-critico" opcoes={SN} defaultValue="nao" />
            <BotaoEnviar>Incluir</BotaoEnviar>
          </Formulario>
        )}
      </Cartao>
    </>
  );
}
