import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Home, MessageCircle, Phone } from "lucide-react";
import { BotaoLink, CabecalhoPagina, Cartao, Selo } from "@/components/ui/primitivos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { Selecao } from "@/components/ui/campos";
import { CamposCliente } from "@/components/telas/CamposCliente";
import { CamposImovel } from "@/components/telas/CamposImovel";
import { exigirModulo } from "@/lib/sessao";
import { obterCliente } from "@/servicos/clientes";
import { ErroDominio } from "@/servicos/erros";
import { podeEditarClientes } from "@/lib/permissoes-dominio";
import { LIGACAO, ORIGEM, TIPO_IMOVEL } from "@/lib/rotulos-dominio";
import { formatarDocumento } from "@/lib/documento";
import { formatarTelefone, linkWhatsapp } from "@/lib/telefone";
import { novoImovel, salvarCliente } from "../acoes";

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
      <div className="grid gap-4 xl:grid-cols-5">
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
            <p className="text-sm text-texto-suave">Orçamentos, ordens de serviço, laudos e garantias deste cliente aparecem aqui a partir das próximas fases.</p>
          </Cartao>
        </div>
        <Cartao titulo="Dados do cliente" idTitulo="dados" className="xl:col-span-2">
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
    </>
  );
}
