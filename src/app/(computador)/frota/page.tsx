import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoPagina, Cartao, Indicador, Selo } from "@/components/ui/primitivos";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasFrota } from "@/components/telas/AbasFrota";
import { exigirModulo } from "@/lib/sessao";
import { custosFrota, listarVeiculos } from "@/servicos/frota";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { novoVeiculo } from "./acoes";
import { diasDoPrazo } from "@/servicos/configuracao";

export const metadata: Metadata = { title: "Frota" };

const reaisPorKm = (c: number | null) => (c == null ? "—" : `${formatarCentavos(c)}/km`);

export default async function Frota() {
  const ctx = await exigirModulo("frota");
  const agora = agoraMs();
  const [veiculos, custos, diasAviso] = await Promise.all([listarVeiculos(ctx), custosFrota(ctx, new Date(agora - 30 * 86_400_000), new Date(agora)), diasDoPrazo(ctx.empresaId, "alerta.vencimento")]);
  const caro = custos.veiculos.filter((v) => v.acimaDaMedia).sort((a, b) => (b.custoPorKmCentavos ?? 0) - (a.custoPorKmCentavos ?? 0))[0];
  const vence = (d: Date | null) => d && d.getTime() - agora < diasAviso * 86_400_000;
  return (
    <>
      <CabecalhoPagina sobretitulo="Operação de campo" titulo="Frota" />
      <AbasFrota atual="/frota" />
      <section aria-label="Resumo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Custo por km da frota (30 dias)" valor={reaisPorKm(custos.mediaPorKmCentavos)} detalhe="Combustível + manutenção ÷ km" />
        <Indicador rotulo="Veículo mais caro" valor={caro ? reaisPorKm(caro.custoPorKmCentavos) : "—"} detalhe={caro ? `${caro.modelo} ${caro.placa}` : "Nenhum acima da média"} tom={caro ? "destaque" : undefined} />
        <Indicador rotulo="Bloqueados" valor={String(veiculos.filter((v) => v.bloqueado).length)} detalhe="Item crítico reprovado no checklist" tom={veiculos.some((v) => v.bloqueado) ? "destaque" : undefined} />
      </section>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Cartao titulo="Veículos" idTitulo="veiculos" className="xl:col-span-3">
          {veiculos.length === 0 ? <p className="text-texto-suave">Nenhum veículo cadastrado.</p> : (
            <ul className="divide-y divide-borda">
              {veiculos.map((v) => {
                const c = custos.veiculos.find((x) => x.id === v.id);
                return (
                  <li key={v.id}>
                    <Link href={`/frota/${v.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-3 hover:bg-fundo">
                      <span className="min-w-0">
                        <span className="block font-semibold">{v.modelo} · {v.placa}</span>
                        <span className="block text-sm text-texto-suave">{v.kmAtual.toLocaleString("pt-BR")} km · {v.comTecnico ? `com ${v.comTecnico}` : "no pátio"} · {reaisPorKm(c?.custoPorKmCentavos ?? null)}</span>
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {v.bloqueado && <Selo tom="perigo">Bloqueado</Selo>}
                        {v.situacao !== "ATIVO" && <Selo>{v.situacao === "MANUTENCAO" ? "Em manutenção" : "Inativo"}</Selo>}
                        {vence(v.vencimentoLicenciamento) && <Selo tom="destaque">Licenciamento {fmtData.format(v.vencimentoLicenciamento!)}</Selo>}
                        {vence(v.vencimentoSeguro) && <Selo tom="destaque">Seguro {fmtData.format(v.vencimentoSeguro!)}</Selo>}
                        {v.proximaRevisaoKm != null && v.kmAtual >= v.proximaRevisaoKm - 500 && <Selo tom="destaque">Revisão aos {v.proximaRevisaoKm.toLocaleString("pt-BR")} km</Selo>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Cartao>
        <Cartao titulo="Cadastrar veículo" idTitulo="novo" className="xl:col-span-2">
          <Formulario acao={novoVeiculo} className="grid grid-cols-2 gap-3" rotulo="Cadastrar veículo">
            <Campo rotulo="Placa" nome="placa" placeholder="ABC1D23" />
            <Campo rotulo="Modelo" nome="modelo" />
            <Campo rotulo="Ano" nome="ano" type="number" />
            <Campo rotulo="Km atual" nome="kmAtual" type="number" />
            <Campo rotulo="Licenciamento vence" nome="vencimentoLicenciamento" type="date" />
            <Campo rotulo="Seguro vence" nome="vencimentoSeguro" type="date" />
            <Campo rotulo="Próxima revisão (km)" nome="proximaRevisaoKm" type="number" />
            <div className="flex items-end"><BotaoEnviar>Cadastrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
