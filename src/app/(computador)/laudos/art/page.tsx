import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasLaudos } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { listarArts, pendenciasArt } from "@/servicos/arts";
import { buscarClientes } from "@/servicos/clientes";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { baixa, novaArt } from "../acoes";

export const metadata: Metadata = { title: "ART" };

const TIPOS = [{ valor: "OBRA_SERVICO", rotulo: "Obra ou serviço" }, { valor: "MULTIPLA", rotulo: "Múltipla (rotina)" }, { valor: "CARGO_FUNCAO", rotulo: "Cargo e função" }];

export default async function Arts({ searchParams }: PageProps<"/laudos/art">) {
  const ctx = await exigirModulo("laudos");
  const sp = await searchParams;
  const [lista, pend, clientes] = await Promise.all([listarArts(ctx), pendenciasArt(ctx), buscarClientes(ctx, {})]);
  const laudoId = typeof sp.laudoId === "string" ? sp.laudoId : "";
  return (
    <>
      <CabecalhoPagina sobretitulo="Laudos e ART" titulo="Controle de ART" />
      <AbasLaudos atual="/laudos/art" />
      <p className="text-sm text-texto-suave">O registro é feito no site do CREA. Aqui é feito o controle: número, vínculo e baixa.</p>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="flex flex-col gap-4 xl:col-span-3">
          <Cartao titulo="Sem ART" idTitulo="pendentes">
            {pend.laudos.length + pend.projetos.length === 0 ? <p className="text-texto-suave">Todos os serviços possuem ART.</p> : (
              <ul className="divide-y divide-borda text-sm">
                {pend.projetos.map((p) => <li key={p.id} className="py-2"><Link className="underline" href={`/projetos/${p.id}`}>Obra #{p.numero} · {p.titulo}</Link></li>)}
                {pend.laudos.map((l) => <li key={l.id} className="py-2"><Link className="underline" href={`/laudos/art?laudoId=${l.id}`}>Laudo nº {l.numero} · {l.titulo}</Link></li>)}
              </ul>
            )}
          </Cartao>
          <Cartao titulo="ARTs" idTitulo="arts">
            {lista.length === 0 ? <p className="text-texto-suave">Nenhuma ART cadastrada.</p> : (
              <ul className="divide-y divide-borda text-sm">
                {lista.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0">
                      <span className="block font-semibold">{a.numero} · {a.descricao}</span>
                      <span className="block text-texto-suave">{fmtData.format(a.registradaEm)} · {a.responsavel}{a.cliente && ` · ${a.cliente}`}{a.projeto && ` · obra #${a.projeto.numero}`}{a.valorTaxaCentavos != null && ` · taxa ${formatarCentavos(a.valorTaxaCentavos)}`}</span>
                    </span>
                    {a.status === "REGISTRADA" && a.tipo !== "CARGO_FUNCAO" ? (
                      <Formulario acao={baixa} rotulo={`Baixar ART ${a.numero}`}><input type="hidden" name="id" value={a.id} /><BotaoEnviar variante="contorno">Dar baixa</BotaoEnviar></Formulario>
                    ) : <Selo tom={a.status === "BAIXADA" ? "primaria" : "neutro"}>{a.status === "BAIXADA" ? `Baixada ${a.baixadaEm ? fmtData.format(a.baixadaEm) : ""}` : a.status === "CANCELADA" ? "Cancelada" : "Cargo e função"}</Selo>}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        </div>
        <Cartao titulo="Registrar ART" idTitulo="nova" className="xl:col-span-2">
          <Formulario acao={novaArt} className="grid grid-cols-2 gap-3" rotulo="Registrar ART">
            {laudoId && <input type="hidden" name="laudoId" value={laudoId} />}
            <Campo rotulo="Número da ART" nome="numero" />
            <Selecao rotulo="Tipo" nome="tipo" opcoes={TIPOS} />
            <div className="col-span-2"><Campo rotulo="Descrição" nome="descricao" defaultValue={laudoId ? pend.laudos.find((l) => l.id === laudoId)?.titulo ?? "" : ""} /></div>
            <div className="col-span-2"><Selecao rotulo="Cliente" nome="clienteId" vazio="—" opcoes={clientes.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} /></div>
            <Selecao rotulo="Obra" nome="projetoId" vazio="—" opcoes={pend.projetos.map((p) => ({ valor: p.id, rotulo: `#${p.numero} ${p.titulo}` }))} />
            <Campo rotulo="Registrada em" nome="registradaEm" type="date" defaultValue={hojeIso(new Date(agoraMs()))} />
            <Campo rotulo="Taxa (R$)" nome="taxa" nomeErro="valorTaxaCentavos" inputMode="decimal" />
            <div className="flex items-end"><BotaoEnviar>Registrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
