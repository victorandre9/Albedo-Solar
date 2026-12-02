import type { Metadata } from "next";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasConfiguracao } from "@/components/telas/AbasConfiguracao";
import { exigirModulo } from "@/lib/sessao";
import { listarPrazos } from "@/servicos/configuracao";
import { salvarPrazo } from "../acoes";

export const metadata: Metadata = { title: "Prazos e validades" };

const UNIDADE: Record<string, string> = { MINUTOS: "minutos", HORAS: "horas", DIAS: "dias", MESES: "meses", ANOS: "anos" };

export default async function Prazos() {
  const ctx = await exigirModulo("configuracoes");
  const prazos = await listarPrazos(ctx);
  return (
    <>
      <CabecalhoPagina sobretitulo="Configurações" titulo="Prazos e validades" />
      <AbasConfiguracao atual="/configuracoes/prazos" />
      <Cartao>
        <p className="mb-3 text-sm text-texto-suave">
          Valores iniciais do levantamento técnico. Precisam ser revisados pelo engenheiro e pelo técnico de segurança da empresa.
        </p>
        <ul className="divide-y divide-borda">
          {prazos.map((p) => (
            <li key={p.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <div>
                <p className="font-semibold">{p.rotulo}</p>
                {p.nota && <p className="text-sm text-texto-suave">{p.nota}</p>}
              </div>
              <Formulario acao={salvarPrazo} className="flex items-center gap-2" rotulo={p.rotulo}>
                <input type="hidden" name="id" value={p.id} />
                <label className="sr-only" htmlFor={`valor-${p.id}`}>{p.rotulo}</label>
                <input id={`valor-${p.id}`} name="valor" type="number" min={0} defaultValue={p.valor} className="min-h-11 w-24 rounded-xl border border-borda-forte bg-superficie px-3" />
                <span className="w-16 text-sm text-texto-suave">{UNIDADE[p.unidade]}</span>
                <BotaoEnviar variante="contorno">Salvar</BotaoEnviar>
              </Formulario>
            </li>
          ))}
        </ul>
      </Cartao>
    </>
  );
}
