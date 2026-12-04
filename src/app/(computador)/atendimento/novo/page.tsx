import type { Metadata } from "next";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasAtendimento } from "@/components/telas/AbasAtendimento";
import { exigirModulo } from "@/lib/sessao";
import { reconhecerTelefone } from "@/servicos/chamados";
import { PERGUNTAS_TRIAGEM } from "@/lib/plantao";
import { enderecoTexto } from "@/lib/rota";
import { formatarTelefone } from "@/lib/telefone";
import { novoChamado } from "../acoes";

export const metadata: Metadata = { title: "Novo chamado" };

export default async function NovoChamado({ searchParams }: PageProps<"/atendimento/novo">) {
  const ctx = await exigirModulo("atendimento");
  const tel = String((await searchParams).tel ?? "");
  const achados = tel ? await reconhecerTelefone(ctx, tel) : [];
  const cli = achados[0];
  return (
    <>
      <CabecalhoPagina sobretitulo="Plantão" titulo="Novo chamado" />
      <AbasAtendimento atual="/atendimento/novo" />
      <Cartao titulo="1. Quem está ligando" idTitulo="tel">
        <form action="/atendimento/novo" className="flex flex-wrap items-end gap-2">
          <div className="min-w-60 flex-1"><label htmlFor="tel" className="text-sm font-semibold">Telefone</label><input id="tel" name="tel" type="tel" defaultValue={tel} autoFocus className="mt-1 block min-h-11 w-full rounded-xl border border-borda-forte bg-superficie px-3" /></div>
          <button className="min-h-11 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Procurar cliente</button>
        </form>
        {tel && <p className="mt-2 text-sm">{cli ? <>Cliente encontrado: <b>{cli.nome}</b></> : "Telefone não cadastrado: preencha o endereço."}</p>}
      </Cartao>
      <Formulario acao={novoChamado} className="flex flex-col gap-4" rotulo="Novo chamado">
        <Cartao titulo="2. Local e ocorrência" idTitulo="dados">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome de quem ligou" nome="nomeContato" defaultValue={cli?.nome ?? ""} />
            <Campo rotulo="Telefone" nome="telefone" type="tel" defaultValue={tel ? formatarTelefone(tel) : ""} />
            {cli && <input type="hidden" name="clienteId" value={cli.id} />}
            {cli && cli.imoveis.length > 0 ? (
              <div className="sm:col-span-2"><Selecao rotulo="Imóvel" nome="imovelId" opcoes={cli.imoveis.map((i) => ({ valor: i.id, rotulo: enderecoTexto(i) }))} /></div>
            ) : (
              <>
                <Campo rotulo="Endereço" nome="endereco" placeholder="Rua, número" />
                <Campo rotulo="Bairro" nome="bairro" />
              </>
            )}
            <div className="sm:col-span-2"><AreaTexto rotulo="Descrição da ocorrência" nome="sintoma" placeholder="Ex.: disjuntor desarmando, curto, sem luz" /></div>
          </div>
        </Cartao>
        <Cartao titulo="3. Triagem de risco" idTitulo="triagem">
          <p className="mb-3 text-sm text-texto-suave">A urgência é calculada pelas respostas. Falta de energia em toda a rua é responsabilidade da concessionária.</p>
          <fieldset className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <legend className="sr-only">Perguntas de risco</legend>
            {PERGUNTAS_TRIAGEM.map((p) => (
              <label key={p.chave} className="flex min-h-11 items-center gap-3 rounded-xl border border-borda-forte bg-superficie px-3">
                <input type="checkbox" name={`t.${p.chave}`} value="sim" className="size-5 accent-[var(--cor-primaria)]" />
                {p.texto}
              </label>
            ))}
          </fieldset>
        </Cartao>
        <div><BotaoEnviar>Abrir chamado</BotaoEnviar></div>
      </Formulario>
    </>
  );
}
