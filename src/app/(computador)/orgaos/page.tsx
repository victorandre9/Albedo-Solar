import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { diasParadosPorOrgao, listarProcessos, ORGAOS, STATUS_PROCESSO } from "@/servicos/orgaos";
import { buscarClientes } from "@/servicos/clientes";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novoProcesso } from "./acoes";

export const metadata: Metadata = { title: "Concessionária e órgãos" };

export default async function Orgaos() {
  const ctx = await exigirModulo("orgaos");
  const agora = new Date(agoraMs());
  const [lista, ind, clientes] = await Promise.all([
    listarProcessos(ctx, { abertos: true }, agora),
    diasParadosPorOrgao(ctx, new Date(agora.getTime() - 90 * 86_400_000), agora),
    buscarClientes(ctx, {}),
  ]);
  const rotulo = (o: string) => ORGAOS.find((x) => x.valor === o)?.rotulo ?? o;
  return (
    <>
      <CabecalhoPagina sobretitulo="Prazos externos" titulo="Concessionária e órgãos" />
      <section aria-label="Dias parados por órgão (90 dias)" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ind.length === 0 ? <Indicador rotulo="Dias parados em órgão" valor="—" detalhe="Sem processos nos últimos 90 dias" /> :
          ind.map((i) => <Indicador key={i.orgao} rotulo={`${rotulo(i.orgao)}: dias esperando`} valor={String(i.processos ? Math.round(i.diasOrgao / i.processos) : 0)} detalhe={`média por processo · ${i.diasNossos} dias em exigência conosco`} />)}
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Processos abertos" idTitulo="abertos" className="xl:col-span-3">
          {lista.length === 0 ? <p className="text-texto-suave">Nenhum processo aberto.</p> : (
            <ul className="divide-y divide-borda">
              {lista.map((p) => (
                <li key={p.id}>
                  <Link href={`/orgaos/${p.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                    <span className="min-w-0">
                      <span className="block font-semibold">{rotulo(p.orgao)} · {p.tipo}</span>
                      <span className="block text-sm text-texto-suave">{p.cliente}{p.protocolo && ` · ${p.protocolo}`} · {STATUS_PROCESSO[p.status]} há {p.diasParado} d{p.prazoResposta && p.status !== "EXIGENCIA" && ` · resposta até ${fmtData.format(p.prazoResposta)}`}</span>
                    </span>
                    <span className="flex gap-1">
                      {p.atrasado && <Selo tom="perigo">Atrasado</Selo>}
                      {p.status === "EXIGENCIA" && <Selo tom="destaque">Pendência interna</Selo>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Processo avulso" idTitulo="novo" className="xl:col-span-2">
          <p className="mb-2 text-sm text-texto-suave">Processos de obra são abertos pela página da obra.</p>
          <Formulario acao={novoProcesso} className="grid grid-cols-2 gap-3" rotulo="Abrir processo avulso">
            <div className="col-span-2"><Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
            <Selecao rotulo="Órgão" nome="orgao" opcoes={ORGAOS.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))} />
            <Campo rotulo="Pedido" nome="tipo" placeholder="Renovação de AVCB" />
            <Campo rotulo="Protocolo" nome="protocolo" />
            <div className="flex items-end"><BotaoEnviar>Abrir</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
