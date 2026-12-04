import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Home, MessageCircle, Phone } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { Campo, Selecao } from "@/components/ui/campos";
import { CamposCliente } from "@/components/telas/CamposCliente";
import { CamposImovel } from "@/components/telas/CamposImovel";
import { exigirModulo } from "@/lib/sessao";
import { obterCliente } from "@/servicos/clientes";
import { ErroDominio } from "@/servicos/erros";
import { podeEditarClientes } from "@/lib/permissoes-dominio";
import { LIGACAO, ORIGEM, TIPO_IMOVEL } from "@/lib/rotulos-dominio";
import { formatarDocumento } from "@/lib/documento";
import { formatarTelefone, linkWhatsapp } from "@/lib/telefone";
import { agendarParaExterno, novoImovel, salvarCliente } from "../acoes";
import { externosParaAgendar } from "@/servicos/visitas";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { salvarCarteira } from "@/app/(computador)/comercial/acoes";
import { HistoricoCliente } from "@/components/telas/HistoricoCliente";
import { listarEquipe } from "@/servicos/usuarios";
import { obterEmpresa } from "@/servicos/configuracao";
import { temPerfil } from "@/lib/permissoes";

export const metadata: Metadata = { title: "Cliente" };

async function carregar(ctx: Awaited<ReturnType<typeof exigirModulo>>, id: string) {
  try {
    return await obterCliente(ctx, id);
  } catch (e) {
    if (e instanceof ErroDominio) notFound();
    throw e;
  }
}

export default async function FichaCliente({ params }: PageProps<"/clientes/[id]">) {
  const ctx = await exigirModulo("clientes");
  const { id } = await params;
  const c = await carregar(ctx, id);
  const edita = podeEditarClientes(ctx.perfis);
  const gestao = temPerfil(ctx.perfis, "DONO", "GESTOR_COMERCIAL");
  const [[equipe, empresa], externos] = await Promise.all([gestao ? Promise.all([listarEquipe(ctx), obterEmpresa(ctx)]) : Promise.resolve([[], null] as const), externosParaAgendar(ctx)]);
  const vendedores = equipe.filter((u) => u.perfis.some((p) => p === "VENDEDOR_INTERNO" || p === "VENDEDOR_EXTERNO" || p === "GESTOR_COMERCIAL" || p === "DONO"));
  const linhasApoio = [...c.apoios, ...Array.from({ length: Math.max(0, 2 - c.apoios.length) }, () => null)];
  const zap = linkWhatsapp(c.whatsapp);
  return (
    <>
      <CabecalhoPagina
        sobretitulo={<>Cliente {c.tipo === "PJ" ? "empresa" : "pessoa física"} {c.origem && <Selo tom="secundaria">{ORIGEM[c.origem]}</Selo>} {!c.ativo && <Selo>Inativo</Selo>}</>}
        titulo={c.nome}
        acoes={
          <>
            {zap && <BotaoLink href={zap} variante="contorno"><MessageCircle aria-hidden="true" size={18} /> WhatsApp</BotaoLink>}
            {c.telefone && <BotaoLink href={`tel:${c.telefone.replace(/\D/g, "")}`} variante="contorno"><Phone aria-hidden="true" size={18} /> Ligar</BotaoLink>}
            <BotaoLink href="/clientes" variante="contorno">Voltar</BotaoLink>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="flex flex-col gap-4 xl:col-span-3">
          <Cartao titulo={`Imóveis (${c.imoveis.length})`} idTitulo="imoveis">
            {c.imoveis.length === 0 && <p className="text-texto-suave">Nenhum endereço cadastrado.</p>}
            <ul className="flex flex-col gap-2">
              {c.imoveis.map((i) => (
                <li key={i.id}>
                  <Link href={`/clientes/${c.id}/imoveis/${i.id}`} className="flex min-h-11 items-start gap-3 rounded-xl border border-borda p-3 hover:bg-fundo">
                    <Home aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-primaria" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{i.apelido ?? `${i.logradouro}${i.numero ? `, ${i.numero}` : ""}`}</span>
                      <span className="block text-sm text-texto-suave">{i.bairro} · {i.cidade}/{i.uf} · {TIPO_IMOVEL[i.tipo]}</span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {i.tipoLigacao && <Selo>{LIGACAO[i.tipoLigacao]}</Selo>}
                        {i.cargaInstaladaKw != null && <Selo>{i.cargaInstaladaKw} kW</Selo>}
                        {i.temSolar && <Selo tom="destaque">Solar{i.potenciaSolarKwp ? ` ${i.potenciaSolarKwp} kWp` : ""}</Selo>}
                        {i.temSpda && <Selo tom="secundaria">SPDA</Selo>}
                        {i.temCarregador && <Selo tom="primaria">Carregador</Selo>}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {edita && (
              <details className="mt-4">
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-borda-forte px-4 font-semibold">Adicionar imóvel</summary>
                <Formulario acao={novoImovel} className="mt-3 flex flex-col gap-3" rotulo="Novo imóvel">
                  <input type="hidden" name="clienteId" value={c.id} />
                  <CamposImovel idPrefixo="novo-imovel-" />
                  <div><BotaoEnviar>Adicionar imóvel</BotaoEnviar></div>
                </Formulario>
              </details>
            )}
          </Cartao>
          <Cartao titulo="Histórico" idTitulo="historico">
            <HistoricoCliente ctx={ctx} clienteId={c.id} />
          </Cartao>
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-2">
        <Cartao titulo="Carteira" idTitulo="carteira">
          <p className="text-sm">Responsável: <b>{c.dono?.nome ?? "sem responsável"}</b>{c.apoios.length > 0 && <> · Apoio: {c.apoios.map((a) => `${a.usuario.nome}${a.percentual != null ? ` (${a.percentual}%)` : ""}`).join(", ")}</>}</p>
          {gestao && empresa && (
            <Formulario acao={salvarCarteira} className="mt-3 flex flex-col gap-3" rotulo="Carteira do cliente">
              <input type="hidden" name="clienteId" value={c.id} />
              <Selecao rotulo="Responsável pela carteira" nome="donoId" idCampo="carteira-dono" vazio="Sem responsável" opcoes={vendedores.map((v) => ({ valor: v.id, rotulo: v.nome }))} defaultValue={c.donoId ?? ""} ajuda="Recebe a comissão." />
              {linhasApoio.map((a, n) => (
                <div key={n} className="grid grid-cols-[1fr_6rem] gap-2">
                  <Selecao rotulo={`Apoio ${n + 1}`} nome="apoioId" idCampo={`apoio-${n}`} vazio="—" opcoes={vendedores.map((v) => ({ valor: v.id, rotulo: v.nome }))} defaultValue={a?.usuarioId ?? ""} />
                  {empresa.modoCarteira === "COMPARTILHADA" ? (
                    <div>
                      <label htmlFor={`apoio-pct-${n}`} className="text-sm font-semibold">% comissão</label>
                      <input id={`apoio-pct-${n}`} name="apoioPercentual" type="number" min={0} max={100} defaultValue={a?.percentual ?? ""} className="mt-1 block min-h-11 w-full rounded-xl border border-borda-forte bg-superficie px-3" />
                    </div>
                  ) : <input type="hidden" name="apoioPercentual" value="" />}
                </div>
              ))}
              <div><BotaoEnviar variante="contorno">Salvar carteira</BotaoEnviar></div>
            </Formulario>
          )}
        </Cartao>
        {externos.length > 0 && (
          <Cartao titulo="Agendar visita do vendedor externo" idTitulo="agendar-externo">
            <Formulario acao={agendarParaExterno} className="grid grid-cols-1 gap-3 sm:grid-cols-2" rotulo="Agendar visita do vendedor externo">
              <input type="hidden" name="clienteId" value={c.id} />
              <Selecao rotulo="Vendedor externo" nome="paraVendedorId" idCampo="agendar-externo-vendedor" opcoes={externos.map((v) => ({ valor: v.id, rotulo: v.nome }))} defaultValue={externos.find((v) => v.id === c.donoId)?.id ?? externos[0].id} />
              <Campo rotulo="Objetivo" nome="objetivo" idCampo="agendar-externo-objetivo" placeholder="Ex.: apresentar proposta" />
              <Campo rotulo="Dia" nome="dia" nomeErro="agendadaPara" idCampo="agendar-externo-dia" type="date" defaultValue={hojeIso(new Date(agoraMs()))} />
              <Campo rotulo="Hora" nome="hora" idCampo="agendar-externo-hora" type="time" defaultValue="09:00" />
              <div className="sm:col-span-2"><BotaoEnviar>Agendar visita</BotaoEnviar></div>
            </Formulario>
          </Cartao>
        )}
        <Cartao titulo="Dados do cliente" idTitulo="dados">
          {edita ? (
            <Formulario acao={salvarCliente} className="flex flex-col gap-3" rotulo="Dados do cliente">
              <input type="hidden" name="id" value={c.id} />
              <CamposCliente c={c} />
              <Selecao rotulo="Situação" nome="ativo" defaultValue={c.ativo ? "sim" : "nao"} opcoes={[{ valor: "sim", rotulo: "Ativo" }, { valor: "nao", rotulo: "Inativo" }]} />
              <div><BotaoEnviar>Salvar</BotaoEnviar></div>
            </Formulario>
          ) : (
            <dl className="grid gap-2 text-sm">
              {c.documento && (<><dt className="text-texto-suave">CPF/CNPJ</dt><dd>{formatarDocumento(c.documento)}</dd></>)}
              {c.whatsapp && (<><dt className="text-texto-suave">WhatsApp</dt><dd>{formatarTelefone(c.whatsapp)}</dd></>)}
              {c.telefone && (<><dt className="text-texto-suave">Telefone</dt><dd>{formatarTelefone(c.telefone)}</dd></>)}
              {c.email && (<><dt className="text-texto-suave">E-mail</dt><dd>{c.email}</dd></>)}
            </dl>
          )}
        </Cartao>
        </div>
      </div>
    </>
  );
}
