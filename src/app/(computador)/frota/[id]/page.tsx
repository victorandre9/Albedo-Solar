import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { dbDaEmpresa } from "@/lib/db";
import { temPerfil } from "@/lib/permissoes";
import { formatarCentavos } from "@/lib/dinheiro";
import { fmtData, fmtHora, hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { acaoVeiculo } from "../acoes";

export const metadata: Metadata = { title: "Veículo" };

const TIPOS = [
  { valor: "REVISAO", rotulo: "Revisão" }, { valor: "CORRETIVA", rotulo: "Corretiva" }, { valor: "AVARIA", rotulo: "Avaria" },
  { valor: "MULTA", rotulo: "Multa" }, { valor: "OUTRO", rotulo: "Outro" },
];

type Resposta = { texto: string; critico: boolean; ok: boolean; obs?: string };

export default async function Veiculo({ params }: PageProps<"/frota/[id]">) {
  const ctx = await exigirModulo("frota");
  const { id } = await params;
  const db = dbDaEmpresa(ctx.empresaId);
  const v = await db.veiculo.findFirst({ where: { id } });
  if (!v) notFound();
  const [checklists, abast, manut, usuarios] = await Promise.all([
    db.checklistVeiculo.findMany({ where: { veiculoId: id }, orderBy: { em: "desc" }, take: 10 }),
    db.abastecimento.findMany({ where: { veiculoId: id }, orderBy: { em: "desc" }, take: 10 }),
    db.manutencaoVeiculo.findMany({ where: { veiculoId: id }, orderBy: { em: "desc" }, take: 10 }),
    db.usuario.findMany({ select: { id: true, nome: true } }),
  ]);
  const nome = Object.fromEntries(usuarios.map((u) => [u.id, u.nome]));
  const iso = (d: Date | null) => (d ? hojeIso(d) : "");
  return (
    <>
      <CabecalhoPagina sobretitulo={<>Frota · {v.kmAtual.toLocaleString("pt-BR")} km {v.bloqueado && <Selo tom="perigo">Bloqueado</Selo>}</>} titulo={`${v.modelo} · ${v.placa}`} acoes={<BotaoLink href="/frota" variante="contorno">Voltar</BotaoLink>} />
      {v.bloqueado && (
        <Cartao titulo="Saída bloqueada" idTitulo="bloqueio" className="border-2 border-perigo">
          <p className="mb-3 text-sm">{v.motivoBloqueio}</p>
          {temPerfil(ctx.perfis, "DONO", "ENGENHEIRO") ? (
            <Formulario acao={acaoVeiculo} className="flex flex-wrap items-end gap-2" rotulo="Liberar veículo">
              <input type="hidden" name="id" value={v.id} /><input type="hidden" name="acao" value="liberar" />
              <div className="min-w-60 flex-1"><Campo rotulo="O que foi resolvido" nome="motivo" nomeErro="_" /></div>
              <BotaoEnviar>Liberar</BotaoEnviar>
            </Formulario>
          ) : <p className="text-sm text-texto-suave">A liberação é feita pelo engenheiro ou pela diretoria, ou por um novo checklist aprovado do técnico.</p>}
        </Cartao>
      )}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao titulo="Checklists de saída" idTitulo="checklists">
          <ul className="divide-y divide-borda text-sm">
            {checklists.map((c) => {
              const falhas = (c.respostas as Resposta[]).filter((r) => !r.ok);
              return (
                <li key={c.id} className="py-2">
                  <p className="flex justify-between gap-2"><span>{fmtData.format(c.em)} {fmtHora.format(c.em)} · {nome[c.tecnicoId]} · {c.km.toLocaleString("pt-BR")} km</span><Selo tom={c.aprovado ? "primaria" : "perigo"}>{c.aprovado ? "Aprovado" : "Reprovado"}</Selo></p>
                  {falhas.length > 0 && <p className="text-texto-suave">Problemas: {falhas.map((f) => `${f.texto}${f.critico ? " (crítico)" : ""}`).join(", ")}</p>}
                </li>
              );
            })}
            {checklists.length === 0 && <li className="text-texto-suave">Nenhum checklist ainda.</li>}
          </ul>
        </Cartao>
        <Cartao titulo="Situação e vencimentos" idTitulo="situacao">
          <Formulario acao={acaoVeiculo} className="grid grid-cols-2 gap-3" rotulo="Situação do veículo">
            <input type="hidden" name="id" value={v.id} /><input type="hidden" name="acao" value="situacao" />
            <Selecao rotulo="Situação" nome="situacao" opcoes={[{ valor: "ATIVO", rotulo: "Ativo" }, { valor: "MANUTENCAO", rotulo: "Em manutenção" }, { valor: "INATIVO", rotulo: "Inativo" }]} defaultValue={v.situacao} />
            <Campo rotulo="Próxima revisão (km)" nome="proximaRevisaoKm" type="number" defaultValue={v.proximaRevisaoKm ?? ""} />
            <Campo rotulo="Licenciamento vence" nome="vencimentoLicenciamento" type="date" defaultValue={iso(v.vencimentoLicenciamento)} />
            <Campo rotulo="Seguro vence" nome="vencimentoSeguro" type="date" defaultValue={iso(v.vencimentoSeguro)} />
            <div><BotaoEnviar variante="contorno">Salvar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
        <Cartao titulo="Abastecimentos" idTitulo="abast">
          <ul className="divide-y divide-borda text-sm">
            {abast.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{fmtData.format(a.em)} · {nome[a.tecnicoId]} · {a.litros.toLocaleString("pt-BR")} L · {a.km.toLocaleString("pt-BR")} km</span>
                <span className="flex items-center gap-2"><span className="numeros">{formatarCentavos(a.valorCentavos)}</span>{a.fotoId && <a className="underline" href={`/api/arquivos/${a.fotoId}`} target="_blank">comprovante</a>}</span>
              </li>
            ))}
            {abast.length === 0 && <li className="text-texto-suave">Nenhum abastecimento.</li>}
          </ul>
        </Cartao>
        <Cartao titulo="Manutenções, avarias e multas" idTitulo="manut">
          <ul className="mb-4 divide-y divide-borda text-sm">
            {manut.map((m) => (
              <li key={m.id} className="flex justify-between gap-2 py-2"><span>{fmtData.format(m.em)} · {TIPOS.find((t) => t.valor === m.tipo)?.rotulo} · {m.descricao}</span><span className="numeros">{formatarCentavos(m.valorCentavos)}</span></li>
            ))}
            {manut.length === 0 && <li className="text-texto-suave">Nada registrado.</li>}
          </ul>
          <Formulario acao={acaoVeiculo} className="grid grid-cols-2 gap-3" rotulo="Registrar manutenção">
            <input type="hidden" name="id" value={v.id} /><input type="hidden" name="acao" value="manutencao" />
            <Selecao rotulo="Tipo" nome="tipo" opcoes={TIPOS} />
            <Campo rotulo="Data" nome="em" type="date" defaultValue={hojeIso(new Date(agoraMs()))} />
            <div className="col-span-2"><Campo rotulo="Descrição" nome="descricao" /></div>
            <Campo rotulo="Valor (R$)" nome="valor" nomeErro="valorCentavos" inputMode="decimal" />
            <Campo rotulo="Km" nome="km" type="number" />
            <div><BotaoEnviar variante="contorno">Registrar</BotaoEnviar></div>
          </Formulario>
        </Cartao>
      </div>
    </>
  );
}
