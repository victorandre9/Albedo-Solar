"use server";

import { executar, lista, numero, simNao, texto, textoCru, type EstadoAcao } from "@/lib/acao";
import { alternarLinha, atualizarConfigEmpresa, atualizarPrazo, salvarEtapas } from "@/servicos/configuracao";
import { atualizarUsuario, criarUsuario, redefinirSenha } from "@/servicos/usuarios";
import type { Perfil } from "@/lib/perfis";

const BASE = "/configuracoes";

export async function salvarEmpresa(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      atualizarConfigEmpresa(ctx, {
        modoCarteira: texto(f, "modoCarteira") as "SEPARADAS",
        minutosRespostaLead: numero(f, "minutosRespostaLead") ?? NaN,
        minutosPromessaPlantao: numero(f, "minutosPromessaPlantao") ?? NaN,
        toleranciaRitmoPct: numero(f, "toleranciaRitmoPct") ?? undefined,
        metaChegadaNoPrazoPct: numero(f, "metaChegadaNoPrazoPct") ?? undefined,
        minutosMetaDespacho: numero(f, "minutosMetaDespacho") ?? undefined,
        toleranciaAtrasoMin: numero(f, "toleranciaAtrasoMin") ?? undefined,
      }),
    { revalidar: [BASE], dados: f },
  );
}

export async function trocarLinha(_: EstadoAcao, f: FormData) {
  const ativa = simNao(f, "ativa");
  return executar((ctx) => alternarLinha(ctx, texto(f, "id") ?? "", ativa as boolean), {
    revalidar: [BASE],
    ok: "Linha atualizada.",
  });
}

export async function salvarEtapasLinha(_: EstadoAcao, f: FormData) {
  const nomes = (texto(f, "etapas") ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  return executar((ctx) => salvarEtapas(ctx, texto(f, "id") ?? "", nomes), { revalidar: [BASE], ok: "Etapas salvas.", dados: f });
}

export async function salvarPrazo(_: EstadoAcao, f: FormData) {
  return executar((ctx) => atualizarPrazo(ctx, texto(f, "id") ?? "", numero(f, "valor") ?? NaN), { revalidar: [`${BASE}/prazos`] });
}

export async function novoUsuario(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      criarUsuario(ctx, {
        nome: texto(f, "nome") ?? "",
        email: texto(f, "email") ?? "",
        senha: texto(f, "senha") ?? "",
        perfis: lista(f, "perfis") as Perfil[],
        telefone: texto(f, "telefone"),
        regiao: texto(f, "regiao"),
      }),
    { revalidar: [`${BASE}/usuarios`], ok: "Usuário criado.", dados: f },
  );
}

export async function editarUsuario(_: EstadoAcao, f: FormData) {
  return executar(
    (ctx) =>
      atualizarUsuario(ctx, texto(f, "id") ?? "", {
        nome: texto(f, "nome"),
        perfis: lista(f, "perfis") as Perfil[],
        ativo: simNao(f, "ativo"),
        telefone: textoCru(f, "telefone"),
        regiao: textoCru(f, "regiao"),
      }),
    { revalidar: [`${BASE}/usuarios`], dados: f },
  );
}

export async function trocarSenha(_: EstadoAcao, f: FormData) {
  return executar((ctx) => redefinirSenha(ctx, texto(f, "id") ?? "", texto(f, "senha") ?? ""), { ok: "Senha redefinida." });
}
