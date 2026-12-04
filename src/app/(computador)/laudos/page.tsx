import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasLaudos } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { listarLaudos, rotuloLaudo, TIPOS_LAUDO } from "@/servicos/laudos";
import { buscarClientes } from "@/servicos/clientes";
import { fmtData, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novoLaudo } from "./acoes";

export const metadata: Metadata = { title: "Laudos e ART" };

export default async function Laudos() {
  const ctx = await exigirModulo("laudos");
  const [lista, clientes] = await Promise.all([listarLaudos(ctx), buscarClientes(ctx, {})]);
  const agora = agoraMs();
  return (
    <>
      <CabecalhoPagina sobretitulo="Documento técnico" titulo="Laudos e ART" acoes={temPerfil(ctx.perfis, "DONO", "ENGENHEIRO") ? <BotaoLink href="/laudos/desempenho" variante="contorno">Desempenho da engenharia</BotaoLink> : undefined} />
      <AbasLaudos atual="/laudos" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Laudos" idTitulo="laudos" className="xl:col-span-3">
          {lista.length === 0 ? <p className="text-texto-suave">Nenhum laudo.</p> : (
            <ul className="divide-y divide-borda">
              {lista.map((l) => (
                <li key={l.id}>
                  <Link href={`/laudos/${l.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                    <span className="min-w-0">
                      <span className="block font-semibold">Nº {l.numero} · {l.titulo}</span>
                      <span className="block text-sm text-texto-suave">{rotuloLaudo(l.tipo)} · {l.cliente} · inspeção {fmtData.format(l.dataInspecao)}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {l.status === "RASCUNHO" ? <Selo tom="destaque">Rascunho</Selo> : l.validoAte && l.validoAte.getTime() < agora ? <Selo tom="perigo">Vencido</Selo> : <Selo tom="primaria">Válido até {l.validoAte && fmtData.format(l.validoAte)}</Selo>}
                      {l.status === "EMITIDO" && !l.artId && <Selo>Sem ART</Selo>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Novo laudo" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoLaudo} className="grid grid-cols-2 gap-3" rotulo="Novo laudo">
            <div className="col-span-2"><Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
            <Selecao rotulo="Tipo" nome="tipo" opcoes={TIPOS_LAUDO.map((t) => ({ valor: t.valor, rotulo: t.rotulo }))} />
            <Campo rotulo="Data da inspeção" nome="dataInspecao" type="date" defaultValue={hojeIso(new Date(agora))} />
            <Campo rotulo="Valor cobrado (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" ajuda="Usado na proposta de renovação." />
            <Campo rotulo="Título (opcional)" nome="titulo" />
            <div><BotaoEnviar>Criar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
