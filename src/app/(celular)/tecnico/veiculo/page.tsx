import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Selo } from "@/components/ui/primitivos";
import { Campo } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirApp } from "@/lib/acesso-celular";
import { itensChecklist, listarVeiculos, meuVeiculo } from "@/servicos/frota";
import { dbDaEmpresa } from "@/lib/db";
import { fmtHora } from "@/lib/datas";
import { abastecer, devolver, enviarChecklist } from "./acoes";

export const metadata: Metadata = { title: "Veículo" };

const CARTAO = "relevo rounded-[18px] border border-borda bg-superficie p-4";

export default async function Veiculo({ searchParams }: PageProps<"/tecnico/veiculo">) {
  const ctx = await exigirApp("tecnico");
  const meu = await meuVeiculo(ctx);
  if (!meu) {
    const pedido = String((await searchParams).v ?? "");
    const [veiculos, itens] = await Promise.all([listarVeiculos(ctx), itensChecklist(ctx, "VEICULO_SAIDA")]);
    const livres = veiculos.filter((v) => v.situacao === "ATIVO" && !v.comTecnico);
    const escolhido = livres.find((v) => v.id === pedido) ?? livres[0];
    return (
      <>
        <CabecalhoCelular linha="Antes da saída" titulo="Checklist do veículo" />
        <main className="flex flex-col gap-3 px-3.5 py-3">
          {livres.length === 0 ? <p className="text-texto-suave">Nenhum veículo livre.</p> : (
            <>
              <form action="/tecnico/veiculo" className="flex items-end gap-2">
                <div className="flex-1"><label htmlFor="v" className="text-sm font-semibold">Veículo</label>
                  <select id="v" name="v" defaultValue={escolhido.id} className="mt-1 block min-h-12 w-full rounded-xl border border-borda-forte bg-superficie px-3">
                    {livres.map((v) => <option key={v.id} value={v.id}>{v.modelo} · {v.placa}{v.bloqueado ? " (bloqueado)" : ""}</option>)}
                  </select>
                </div>
                <button className="min-h-12 rounded-xl border border-borda-forte bg-superficie px-4 font-semibold">Trocar</button>
              </form>
              {escolhido.bloqueado && <p className="rounded-xl bg-perigo-suave p-3 text-sm text-perigo">Bloqueado: {escolhido.motivoBloqueio}. Só sai com checklist aprovado.</p>}
              <Formulario acao={enviarChecklist} className={`${CARTAO} flex flex-col gap-3`} rotulo="Checklist de saída">
                <input type="hidden" name="veiculoId" value={escolhido.id} />
                <Campo rotulo="Km no painel" nome="km" type="number" inputMode="numeric" defaultValue={escolhido.kmAtual} />
                {itens.map((i) => (
                  <fieldset key={i.id} className="rounded-xl border border-borda p-3">
                    <legend className="px-1 text-sm font-semibold">{i.texto} {i.critico && <Selo tom="perigo">crítico</Selo>}</legend>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <label className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-borda-forte"><input type="radio" name={`r.${i.id}`} value="ok" required className="size-5 accent-[var(--cor-primaria)]" /> OK</label>
                      <label className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-borda-forte"><input type="radio" name={`r.${i.id}`} value="problema" className="size-5 accent-[var(--cor-perigo)]" /> Problema</label>
                    </div>
                    <label className="sr-only" htmlFor={`o-${i.id}`}>Observação sobre {i.texto}</label>
                    <input id={`o-${i.id}`} name={`o.${i.id}`} placeholder="Observação (opcional)" className="mt-2 block min-h-11 w-full rounded-xl border border-borda bg-superficie px-3 text-sm" />
                  </fieldset>
                ))}
                <BotaoEnviar className="min-h-12 w-full text-base">Enviar checklist e liberar saída</BotaoEnviar>
              </Formulario>
            </>
          )}
        </main>
      </>
    );
  }
  const { veiculo, uso } = meu;
  const local = await dbDaEmpresa(ctx.empresaId).localEstoque.findFirst({ where: { veiculoId: veiculo.id }, include: { saldos: true } });
  const itens = local?.saldos.length
    ? await dbDaEmpresa(ctx.empresaId).itemCatalogo.findMany({ where: { id: { in: local.saldos.map((s) => s.itemId) } }, select: { id: true, nome: true, unidade: true } })
    : [];
  const nome = Object.fromEntries(itens.map((i) => [i.id, i]));
  const saldos = (local?.saldos ?? []).filter((s) => s.quantidade !== 0 || s.minimo > 0);
  return (
    <>
      <CabecalhoCelular linha={`Saída às ${fmtHora.format(uso.inicio)} com ${uso.kmInicio.toLocaleString("pt-BR")} km`} titulo={`${veiculo.modelo} ${veiculo.placa}`} />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        <section aria-labelledby="estoque" className={CARTAO}>
          <h2 id="estoque" className="font-bold">Estoque do veículo</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {saldos.map((s) => (
              <li key={s.id} className="flex justify-between gap-2">
                <span>{nome[s.itemId]?.nome}</span>
                <span className="numeros">{s.quantidade.toLocaleString("pt-BR")} {nome[s.itemId]?.unidade} {s.quantidade < s.minimo && <Selo tom="destaque">repor</Selo>}</span>
              </li>
            ))}
            {saldos.length === 0 && <li className="text-texto-suave">Sem itens registrados no veículo.</li>}
          </ul>
        </section>
        <Formulario acao={abastecer} className={`${CARTAO} grid grid-cols-2 gap-3`} rotulo="Abastecimento">
          <h2 className="col-span-2 font-bold">Abastecimento</h2>
          <input type="hidden" name="veiculoId" value={veiculo.id} />
          <Campo rotulo="Km" nome="km" idCampo="ab-km" type="number" inputMode="numeric" />
          <Campo rotulo="Litros" nome="litros" inputMode="decimal" />
          <Campo rotulo="Valor (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" />
          <div>
            <label htmlFor="foto" className="text-sm font-semibold">Foto do comprovante</label>
            <input id="foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="mt-1 block w-full text-sm" />
          </div>
          <div className="col-span-2"><BotaoEnviar variante="contorno" className="w-full">Registrar abastecimento</BotaoEnviar></div>
        </Formulario>
        <Formulario acao={devolver} className={`${CARTAO} flex flex-col gap-3`} rotulo="Devolver veículo">
          <h2 className="font-bold">Fim do dia</h2>
          <Campo rotulo="Km no painel" nome="km" idCampo="dev-km" type="number" inputMode="numeric" />
          <BotaoEnviar className="min-h-12 w-full">Devolver veículo</BotaoEnviar>
        </Formulario>
      </main>
    </>
  );
}
