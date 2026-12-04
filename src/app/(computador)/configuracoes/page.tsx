import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasConfiguracao } from "@/components/telas/AbasConfiguracao";
import { exigirModulo } from "@/lib/sessao";
import { listarLinhas, obterEmpresa } from "@/servicos/configuracao";
import { salvarEmpresa, trocarLinha } from "./acoes";
import { salvarEstiloEmpresa } from "@/app/acoes/estilo";
import { temaDaEmpresaAtual } from "@/lib/tema/empresa";

export const metadata: Metadata = { title: "Configurações" };

const MODOS = [
  { valor: "EXTERNO_DONO_INTERNO_APOIA", rotulo: "Vendedor externo é o responsável; o interno apoia vários externos" },
  { valor: "SEPARADAS", rotulo: "Carteiras separadas (sem apoio)" },
  { valor: "COMPARTILHADA", rotulo: "Carteira compartilhada com divisão de comissão" },
];

const FLUXO: Record<string, string> = {
  CHAMADO: "Chamado",
  SERVICO_CURTO: "Serviço curto",
  PROJETO: "Projeto",
  CONTRATO_RECORRENTE: "Contrato recorrente",
  VENDA_PRODUTO: "Venda de produto",
  DOCUMENTO_TECNICO: "Documento técnico",
};

export default async function Configuracoes() {
  const ctx = await exigirModulo("configuracoes");
  const [empresa, linhas, tema] = await Promise.all([obterEmpresa(ctx), listarLinhas(ctx), temaDaEmpresaAtual()]);
  return (
    <>
      <CabecalhoPagina sobretitulo={empresa.nome} titulo="Configurações" />
      <AbasConfiguracao atual="/configuracoes" />

      <Cartao titulo="Empresa" idTitulo="empresa">
        <Formulario acao={salvarEmpresa} className="grid grid-cols-1 gap-4 sm:grid-cols-3" rotulo="Configuração da empresa">
          <>
              <div className="sm:col-span-3">
                <Selecao rotulo="Modo de carteira dos vendedores" nome="modoCarteira" opcoes={MODOS} defaultValue={empresa.modoCarteira} />
              </div>
              <Campo rotulo="Minutos para responder um lead" nome="minutosRespostaLead" type="number" min={1} defaultValue={empresa.minutosRespostaLead} ajuda="Sem resposta, o lead passa para o próximo vendedor." />
              <Campo rotulo="Promessa de chegada do plantão (min)" nome="minutosPromessaPlantao" type="number" min={5} defaultValue={empresa.minutosPromessaPlantao} />
              <Campo rotulo="Meta de chegada no prazo (%)" nome="metaChegadaNoPrazoPct" type="number" min={50} max={100} defaultValue={empresa.metaChegadaNoPrazoPct} ajuda="Percentual de chamados atendidos dentro da promessa." />
              <Campo rotulo="Meta de tempo até o despacho (min)" nome="minutosMetaDespacho" type="number" min={1} defaultValue={empresa.minutosMetaDespacho} ajuda="Entre abrir o chamado e enviar o técnico." />
              <Campo rotulo="Atraso tolerado na OS agendada (min)" nome="toleranciaAtrasoMin" type="number" min={0} defaultValue={empresa.toleranciaAtrasoMin} ajuda="Até esse atraso, o início conta como pontual." />
              <Campo rotulo="Faixa do ritmo das metas (%)" nome="toleranciaRitmoPct" type="number" min={0} max={50} defaultValue={empresa.toleranciaRitmoPct} ajuda="Em torno do esperado até hoje, conta como no ritmo." />
              <div className="flex items-end">
                <BotaoEnviar>Salvar</BotaoEnviar>
              </div>
            </>
        </Formulario>
      </Cartao>

      <Cartao titulo="Aparência" idTitulo="aparencia">
        <Formulario acao={salvarEstiloEmpresa} className="grid grid-cols-1 gap-4 sm:grid-cols-3" rotulo="Visual padrão da empresa">
          <>
            <div className="sm:col-span-2">
              <Selecao rotulo="Visual padrão do app" nome="estilo" defaultValue={tema.estilo} opcoes={[
                { valor: "moderno", rotulo: "Moderno (vidro claro)" },
                { valor: "classico", rotulo: "Clássico (verde profundo)" },
              ]} ajuda="Vale para toda a equipe. Cada pessoa ainda pode trocar o próprio visual no menu do perfil." />
            </div>
            <div className="flex items-end">
              <BotaoEnviar>Salvar</BotaoEnviar>
            </div>
          </>
        </Formulario>
      </Cartao>

      <Cartao titulo="Linhas de serviço" idTitulo="linhas">
        <p className="mb-3 text-sm text-texto-suave">Ative apenas as linhas atendidas pela empresa. Linhas desativadas não aparecem em orçamentos, funis e relatórios.</p>
        <ul className="divide-y divide-borda">
          {linhas.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {l.nome} {!l.ativa && <Selo>Desativada</Selo>}
                </p>
                <p className="text-sm text-texto-suave">
                  {l.fluxos.map((f) => FLUXO[f]).join(" · ")} · {l.etapas.length} etapas
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/configuracoes/linhas/${l.id}`} className="inline-flex min-h-11 items-center rounded-xl border border-borda-forte px-4 text-sm font-semibold">
                  Etapas
                </Link>
                <Formulario acao={trocarLinha}>
                  <input type="hidden" name="id" value={l.id} />
                  <input type="hidden" name="ativa" value={l.ativa ? "nao" : "sim"} />
                  <BotaoEnviar variante={l.ativa ? "contorno" : "acao"}>{l.ativa ? "Desativar" : "Ativar"}</BotaoEnviar>
                </Formulario>
              </div>
            </li>
          ))}
        </ul>
      </Cartao>
    </>
  );
}
