"use server";

import { redirect } from "next/navigation";
import { executar, numero, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { atualizarCliente, atualizarImovel, criarCliente, criarImovel } from "@/servicos/clientes";
import { agendarVisita } from "@/servicos/visitas";

type Origem = "WHATSAPP";

function lerCliente(f: FormData) {
  return {
    tipo: (texto(f, "tipo") ?? "PF") as "PF" | "PJ",
    nome: textoCru(f, "nome") ?? "",
    documento: textoCru(f, "documento"),
    telefone: textoCru(f, "telefone"),
    whatsapp: textoCru(f, "whatsapp"),
    email: textoCru(f, "email"),
    origem: (texto(f, "origem") ?? null) as Origem | null,
    observacoes: textoCru(f, "observacoes"),
  };
}

function nulo(v: number | undefined) {
  return v === undefined ? null : v;
}

/** Lê os campos do imóvel (com prefixo, ex.: "imovel."). */
function lerImovel(f: FormData, p = "") {
  const c = (n: string) => `${p}${n}`;
  return {
    apelido: textoCru(f, c("apelido")),
    tipo: texto(f, c("tipo")) as "RESIDENCIA" | undefined,
    logradouro: textoCru(f, c("logradouro")) ?? "",
    numero: textoCru(f, c("numero")),
    complemento: textoCru(f, c("complemento")),
    bairro: textoCru(f, c("bairro")) ?? "",
    cidade: textoCru(f, c("cidade")) ?? "",
    uf: textoCru(f, c("uf")) ?? "",
    cep: textoCru(f, c("cep")),
    tipoLigacao: (texto(f, c("tipoLigacao")) ?? null) as "TRIFASICA" | null,
    padraoEntrada: textoCru(f, c("padraoEntrada")),
    cargaInstaladaKw: nulo(numero(f, c("cargaInstaladaKw"))),
    quadro: textoCru(f, c("quadro")),
    temSpda: simNao(f, c("temSpda")),
    temSolar: simNao(f, c("temSolar")),
    potenciaSolarKwp: nulo(numero(f, c("potenciaSolarKwp"))),
    temCarregador: simNao(f, c("temCarregador")),
    observacoes: textoCru(f, c("observacoes")),
  };
}

export async function novoCliente(_: EstadoAcao, f: FormData): Promise<EstadoAcao> {
  let id = "";
  // Qualquer campo de endereço preenchido (além de cidade/UF, que vêm prontos) cria o imóvel e valida rua e bairro.
  const comImovel = ["logradouro", "numero", "complemento", "bairro", "cep", "apelido"].some((n) => texto(f, `imovel.${n}`));
  const r = await executar(
    async (ctx) => {
      const c = await criarCliente(ctx, { ...lerCliente(f), imovel: comImovel ? lerImovel(f, "imovel.") : undefined });
      id = c.id;
    },
    { revalidar: ["/clientes"], dados: f },
  );
  if (r.erro) return r;
  redirect(`/clientes/${id}`);
}

export async function salvarCliente(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  return executar((ctx) => atualizarCliente(ctx, id, { ...lerCliente(f), ativo: simNao(f, "ativo") }), {
    revalidar: [`/clientes/${id}`, "/clientes"],
    dados: f,
  });
}

export async function novoImovel(_: EstadoAcao, f: FormData) {
  const clienteId = texto(f, "clienteId") ?? "";
  return executar((ctx) => criarImovel(ctx, clienteId, lerImovel(f)), { revalidar: [`/clientes/${clienteId}`], ok: "Imóvel adicionado.", dados: f });
}

export async function salvarImovel(_: EstadoAcao, f: FormData) {
  const id = texto(f, "id") ?? "";
  const clienteId = texto(f, "clienteId") ?? "";
  return executar((ctx) => atualizarImovel(ctx, id, lerImovel(f)), { revalidar: [`/clientes/${clienteId}`, `/clientes/${clienteId}/imoveis/${id}`], dados: f });
}

/** Interno, gestor ou diretoria agenda a visita do vendedor externo. */
export async function agendarParaExterno(_: EstadoAcao, f: FormData) {
  const dia = texto(f, "dia");
  const hora = texto(f, "hora");
  const clienteId = texto(f, "clienteId") ?? "";
  return executar(
    (ctx) =>
      agendarVisita(ctx, {
        clienteId,
        paraVendedorId: texto(f, "paraVendedorId") ?? "",
        agendadaPara: dia && hora ? new Date(`${dia}T${hora}:00-03:00`) : (undefined as unknown as Date),
        objetivo: textoCru(f, "objetivo") ?? "",
      }),
    { revalidar: [`/clientes/${clienteId}`, "/comercial/desempenho", "/comercial/visitas", "/vendedor"], ok: "Visita agendada para o vendedor externo.", dados: f },
  );
}
