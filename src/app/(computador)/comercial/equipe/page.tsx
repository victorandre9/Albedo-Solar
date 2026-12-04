import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Marcacoes, Selecao, AreaTexto } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasComercial } from "@/components/telas/AbasComercial";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { listarVendedores } from "@/servicos/carteira";
import { listarLinhas, obterEmpresa } from "@/servicos/configuracao";
import { papel } from "@/lib/rotulos";
import { salvarDistribuicao, salvarVendedor } from "../acoes";

export const metadata: Metadata = { title: "Equipe e distribuição" };

const MODOS = [
  { valor: "RODIZIO", rotulo: "Rodízio entre todos" },
  { valor: "REGIAO", rotulo: "Por região (bairros do vendedor)" },
  { valor: "LINHA", rotulo: "Por linha de serviço" },
];

export default async function EquipeComercial() {
  const ctx = await exigirModulo("comercial");
  if (!temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL")) notFound();
  const [vendedores, linhas, empresa] = await Promise.all([listarVendedores(ctx), listarLinhas(ctx, { soAtivas: true }), obterEmpresa(ctx)]);
  const externos = vendedores.filter((v) => v.perfis.includes("VENDEDOR_EXTERNO"));
  const opLinhas = linhas.map((l) => ({ valor: l.tipo, rotulo: l.nome }));
  return (
    <>
      <CabecalhoPagina sobretitulo="Comercial" titulo="Equipe e distribuição" />
      <AbasComercial atual="/comercial/equipe" perfis={ctx.perfis} />
      <Cartao titulo="Distribuição de leads" idTitulo="dist">
        <Formulario acao={salvarDistribuicao} className="flex flex-wrap items-end gap-3" rotulo="Regra de distribuição">
          <div className="min-w-64 flex-1"><Selecao rotulo="Regra" nome="modo" opcoes={MODOS} defaultValue={empresa.modoDistribuicao} ajuda={`Sem resposta em ${empresa.minutosRespostaLead} min, o lead é repassado ao próximo vendedor (ajuste em Configurações).`} /></div>
          <BotaoEnviar>Salvar regra</BotaoEnviar>
        </Formulario>
      </Cartao>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {vendedores.map((v) => (
          <Cartao key={v.id} titulo={v.nome} idTitulo={`v-${v.id}`}>
            <p className="mb-3 text-sm text-texto-suave">{papel(v.perfis)} · {v._count.clientesDono} clientes na carteira</p>
            <Formulario acao={salvarVendedor} className="flex flex-col gap-3" rotulo={`Configuração de ${v.nome}`}>
              <input type="hidden" name="id" value={v.id} />
              <Selecao rotulo="Recebe leads automaticamente" nome="recebeLeads" idCampo={`rl-${v.id}`} defaultValue={v.recebeLeads ? "sim" : "nao"} opcoes={[{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }]} />
              <AreaTexto rotulo="Bairros da região" nome="bairros" idCampo={`b-${v.id}`} rows={2} defaultValue={v.bairros.join(", ")} ajuda="Separe por vírgulas." />
              <Marcacoes rotulo="Linhas que vende (vazio = todas)" nome="linhasVenda" opcoes={opLinhas} marcadas={v.linhasVenda} />
              {v.perfis.includes("VENDEDOR_INTERNO") && externos.length > 0 && (
                <>
                  <input type="hidden" name="apoiaExternos" value="" />
                  <Marcacoes rotulo="Apoia os externos" nome="apoiaExternos" opcoes={externos.map((e) => ({ valor: e.id, rotulo: e.nome }))} marcadas={v.apoiaExternos.map((a) => a.externoId)} />
                </>
              )}
              <div><BotaoEnviar variante="contorno">Salvar</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        ))}
      </div>
    </>
  );
}
