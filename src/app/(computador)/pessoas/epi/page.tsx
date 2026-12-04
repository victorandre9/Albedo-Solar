import type { Metadata } from "next";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasPessoas } from "@/components/telas/AbasFerramentas";
import { exigirModulo } from "@/lib/sessao";
import { listarTiposEpi } from "@/servicos/pessoas";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novoEpi } from "../acoes";

export const metadata: Metadata = { title: "Tipos de EPI" };

export default async function TiposEpi() {
  const ctx = await exigirModulo("pessoas");
  const tipos = await listarTiposEpi(ctx);
  const agora = agoraMs();
  return (
    <>
      <CabecalhoPagina sobretitulo="Pessoas" titulo="Tipos de EPI" />
      <AbasPessoas atual="/pessoas/epi" dono={ctx.perfis.includes("DONO")} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="EPIs" idTitulo="lista" className="xl:col-span-3">
          <ul className="divide-y divide-borda text-sm">
            {tipos.map((t) => (
              <li key={t.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span><strong>{t.nome}</strong>{t.ca && ` · CA ${t.ca}`}{t.trocaDias && ` · troca a cada ${t.trocaDias} dias`}</span>
                {t.validadeCA && <Selo tom={t.validadeCA.getTime() < agora ? "perigo" : "neutro"}>CA até {fmtData.format(t.validadeCA)}</Selo>}
              </li>
            ))}
            {tipos.length === 0 && <li className="text-texto-suave">Nenhum EPI cadastrado.</li>}
          </ul>
        </Cartao>
        <Cartao titulo="Cadastrar EPI" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoEpi} className="grid grid-cols-2 gap-3" rotulo="Cadastrar EPI">
            <div className="col-span-2"><Campo rotulo="Nome" nome="nome" placeholder="Luva isolante classe 0" /></div>
            <Campo rotulo="Número do CA" nome="ca" />
            <Campo rotulo="Validade do CA" nome="validadeCA" type="date" />
            <Campo rotulo="Trocar a cada (dias)" nome="trocaDias" type="number" />
            <div className="flex items-end"><BotaoEnviar>Cadastrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
