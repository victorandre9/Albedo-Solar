import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { Campo, Marcacoes } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasPessoas } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { salvarRegras } from "../acoes";

export const metadata: Metadata = { title: "Jornada e exigências" };

export default async function Regras() {
  const ctx = await exigirModulo("pessoas");
  if (!ctx.perfis.includes("DONO")) notFound();
  const e = await dbDaEmpresa(ctx.empresaId).empresa.findFirst({ select: { jornadaDiariaMin: true, percHoraExtra: true, treinamentosEscala: true } });
  if (!e) notFound();
  return (
    <>
      <CabecalhoPagina sobretitulo="Pessoas" titulo="Jornada e exigências" />
      <AbasPessoas atual="/pessoas/regras" dono />
      <Cartao titulo="Regras da empresa" idTitulo="regras">
        <p className="mb-3 text-sm text-texto-suave">Ponto gerencial: serve para gestão e custo. O ponto oficial e a folha seguem com o contador.</p>
        <Formulario acao={salvarRegras} className="grid max-w-2xl grid-cols-2 gap-3" rotulo="Regras de pessoas">
          <Campo rotulo="Jornada diária (horas)" nome="jornadaHoras" nomeErro="jornadaDiariaMin" inputMode="decimal" defaultValue={String(e.jornadaDiariaMin / 60).replace(".", ",")} />
          <Campo rotulo="Adicional da hora extra (%)" nome="percHoraExtra" type="number" defaultValue={e.percHoraExtra} />
          <div className="col-span-2">
            <Marcacoes rotulo="Exigir para escala de plantão e despacho" nome="treinamentosEscala" marcadas={e.treinamentosEscala}
              opcoes={[{ valor: "NR10", rotulo: "NR-10 válida" }, { valor: "NR35", rotulo: "NR-35 válida" }]} />
            <p className="mt-1 text-xs text-texto-suave">Sem opções marcadas, a escala não é bloqueada. Prazos de reciclagem ficam em Configurações › Prazos.</p>
          </div>
          <div><BotaoEnviar>Salvar</BotaoEnviar></div>
        </Formulario>
      </Cartao>
    </>
  );
}
