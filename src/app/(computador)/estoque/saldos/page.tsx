import type { Metadata } from "next";
import { CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { AbasEstoque } from "@/components/telas/AbasEstoque";
import { exigirModulo } from "@/lib/sessao";
import { temPerfil } from "@/lib/permissoes";
import { almoxarifado, aRepor, locais, saldos } from "@/servicos/estoque";
import { listarItens } from "@/servicos/catalogo";
import { movimentoEstoque } from "../acoes";

export const metadata: Metadata = { title: "Saldos e reposição" };

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export default async function Saldos() {
  const ctx = await exigirModulo("estoque");
  const [lista, faltas, ls, produtos, alm] = await Promise.all([saldos(ctx), aRepor(ctx), locais(ctx), listarItens(ctx, { tipo: "PRODUTO", soAtivos: true }), almoxarifado(ctx)]);
  const opLocais = ls.map((l) => ({ valor: l.id, rotulo: l.nome }));
  const opItens = produtos.map((p) => ({ valor: p.id, rotulo: `${p.nome} (${p.unidade})` }));
  const opera = temPerfil(ctx.perfis, "DONO", "ATENDENTE", "ENGENHEIRO", "FINANCEIRO");
  return (
    <>
      <CabecalhoPagina sobretitulo="Estoque e produtos" titulo="Saldos e reposição" />
      <AbasEstoque atual="/estoque/saldos" />
      {faltas.length > 0 && (
        <Cartao titulo={`Repor (${faltas.length})`} idTitulo="repor">
          <ul className="flex flex-col gap-2 text-sm">
            {faltas.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-fundo p-2.5">
                <span><b>{f.item?.nome}</b> · {f.local.nome}: tem {fmt(f.quantidade)}, mínimo {fmt(f.minimo)} <Selo tom="destaque">faltam {fmt(f.faltam)}</Selo></span>
                {opera && f.localId !== alm.id && (
                  <Formulario acao={movimentoEstoque}>
                    <input type="hidden" name="acao" value="transferir" /><input type="hidden" name="itemId" value={f.itemId} />
                    <input type="hidden" name="origemId" value={alm.id} /><input type="hidden" name="destinoId" value={f.localId} />
                    <input type="hidden" name="quantidade" value={String(f.faltam)} />
                    <BotaoEnviar variante="contorno" className="text-sm">Repor do almoxarifado</BotaoEnviar>
                  </Formulario>
                )}
              </li>
            ))}
          </ul>
        </Cartao>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ls.map((l) => {
          const doLocal = lista.filter((s) => s.localId === l.id);
          return (
            <Cartao key={l.id} titulo={l.nome} idTitulo={`l-${l.id}`}>
              {doLocal.length === 0 ? <p className="text-sm text-texto-suave">Vazio.</p> : (
                <ul className="divide-y divide-borda text-sm">
                  {doLocal.map((s) => (
                    <li key={s.id} className="flex justify-between gap-2 py-1.5">
                      <span>{s.item?.nome}</span>
                      <span className="numeros">{fmt(s.quantidade)} {s.item?.unidade}{s.minimo > 0 ? ` · mín. ${fmt(s.minimo)}` : ""} {s.quantidade < 0 && <Selo tom="perigo">negativo: acertar</Selo>}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Cartao>
          );
        })}
      </div>
      {opera && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Cartao titulo="Entrada" idTitulo="entrada">
            <Formulario acao={movimentoEstoque} className="grid grid-cols-2 gap-3" rotulo="Entrada de estoque">
              <input type="hidden" name="acao" value="entrada" />
              <div className="col-span-2"><Selecao rotulo="Produto" nome="itemId" idCampo="e-item" vazio="Escolha" opcoes={opItens} /></div>
              <Campo rotulo="Quantidade" nome="quantidade" idCampo="e-qtd" inputMode="decimal" />
              <Selecao rotulo="Local" nome="localId" idCampo="e-local" opcoes={opLocais} defaultValue={alm.id} />
              <Campo rotulo="Custo unitário (R$)" nome="custo" idCampo="e-custo" inputMode="decimal" />
              <Campo rotulo="Nº da nota (referência)" nome="nota" idCampo="e-nota" ajuda="Apenas para referência: o sistema não lê nem emite notas fiscais." />
              <div><BotaoEnviar>Registrar entrada</BotaoEnviar></div>
            </Formulario>
          </Cartao>
          <Cartao titulo="Transferir" idTitulo="transferir">
            <Formulario acao={movimentoEstoque} className="grid grid-cols-2 gap-3" rotulo="Transferir estoque">
              <input type="hidden" name="acao" value="transferir" />
              <div className="col-span-2"><Selecao rotulo="Produto" nome="itemId" idCampo="t-item" vazio="Escolha" opcoes={opItens} /></div>
              <Selecao rotulo="De" nome="origemId" idCampo="t-de" opcoes={opLocais} defaultValue={alm.id} />
              <Selecao rotulo="Para" nome="destinoId" idCampo="t-para" opcoes={opLocais} />
              <Campo rotulo="Quantidade" nome="quantidade" idCampo="t-qtd" inputMode="decimal" />
              <div className="flex items-end"><BotaoEnviar variante="contorno">Transferir</BotaoEnviar></div>
            </Formulario>
          </Cartao>
          <Cartao titulo="Mínimo do local (kit do veículo)" idTitulo="minimo">
            <Formulario acao={movimentoEstoque} className="grid grid-cols-2 gap-3" rotulo="Definir mínimo">
              <input type="hidden" name="acao" value="minimo" />
              <div className="col-span-2"><Selecao rotulo="Produto" nome="itemId" idCampo="m-item" vazio="Escolha" opcoes={opItens} /></div>
              <Selecao rotulo="Local" nome="localId" idCampo="m-local" opcoes={opLocais} />
              <Campo rotulo="Mínimo" nome="quantidade" idCampo="m-qtd" nomeErro="minimo" inputMode="decimal" />
              <div><BotaoEnviar variante="contorno">Salvar mínimo</BotaoEnviar></div>
            </Formulario>
          </Cartao>
          <Cartao titulo="Ajuste de contagem" idTitulo="ajuste">
            <Formulario acao={movimentoEstoque} className="grid grid-cols-2 gap-3" rotulo="Ajustar estoque">
              <input type="hidden" name="acao" value="ajustar" />
              <div className="col-span-2"><Selecao rotulo="Produto" nome="itemId" idCampo="a-item" vazio="Escolha" opcoes={opItens} /></div>
              <Selecao rotulo="Local" nome="localId" idCampo="a-local" opcoes={opLocais} />
              <Campo rotulo="Quantidade contada" nome="quantidade" idCampo="a-qtd" inputMode="decimal" />
              <div className="col-span-2"><Campo rotulo="Motivo" nome="motivo" idCampo="a-motivo" /></div>
              <div><BotaoEnviar variante="contorno">Ajustar</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        </div>
      )}
    </>
  );
}
