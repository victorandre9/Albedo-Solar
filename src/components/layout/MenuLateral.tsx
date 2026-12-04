"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Ellipsis, Menu, X } from "lucide-react";
import { BotaoSair } from "@/components/telas/BotaoSair";
import type { ItemMenu } from "@/lib/navegacao";
import type { Estilo, Tema } from "@/lib/tema/tema";
import { Icone } from "@/components/ui/Icone";
import { Marca } from "./Marca";
import { estaAtivo } from "./ativo";

import { iniciais } from "@/lib/iniciais";

export { iniciais };

export type GrupoMenu = { grupo?: string; itens: ItemMenu[] };

/**
 * Navegação do escritório. Clássico: barra no topo (celular) e menu lateral (computador).
 * Moderno: cabeçalho de vidro com menu e perfil, menu inferior flutuante no celular e lateral clara no computador.
 * Os itens são sempre os que o perfil abre (vêm prontos de quem chama).
 */
export function MenuLateral({
  marca,
  grupos,
  usuario,
  acaoSair,
  rotuloSair = "Sair",
  estilo = "classico",
  abasInferior,
  extraPerfil,
  subtitulo = "Inteligência operacional",
}: {
  marca: Tema["marca"];
  grupos: GrupoMenu[];
  usuario?: { nome: string; papel: string };
  acaoSair?: () => Promise<void>;
  /** "Trocar usuário" na demonstração (fica no botão de perfil e no fim do menu). */
  rotuloSair?: string;
  estilo?: Estilo;
  /** Atalhos do menu inferior (visual moderno, celular). */
  abasInferior?: ItemMenu[];
  /** Conteúdo extra do bloco do usuário (ex.: troca de visual). */
  extraPerfil?: ReactNode;
  subtitulo?: string;
}) {
  const rota = usePathname();
  const [aberto, setAberto] = useState(false);
  const moderno = estilo === "moderno";

  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("keydown", fechar);
    return () => document.removeEventListener("keydown", fechar);
  }, [aberto]);

  const itensMenu = grupos.map((grupo, i) => (
    <div key={grupo.grupo ?? i} className="mb-1">
      {grupo.grupo && (
        <p className="px-3 pt-4 pb-1 text-xs font-semibold tracking-wider text-texto-suave uppercase">{grupo.grupo}</p>
      )}
      <ul>
        {grupo.itens.map((item) => {
          const ativo = estaAtivo(rota, item.href);
          return (
            <li key={item.slug}>
              <Link
                href={item.href}
                aria-current={ativo ? "page" : undefined}
                onClick={() => setAberto(false)}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors moderno:rounded-xl moderno:text-[15px] ${
                  ativo
                    ? moderno ? "fundo-selecao font-semibold" : "relevo fundo-primaria-suave font-semibold text-primaria-texto"
                    : "text-texto hover:bg-fundo"
                }`}
              >
                <Icone nome={item.icone} size={18} className={ativo ? (moderno ? "text-primaria-texto" : "text-primaria") : "text-texto-suave"} />
                {item.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));

  const blocoUsuario = usuario && (
    <div className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-semibold">{usuario.nome}</p>
        <p className="text-xs text-texto-suave">{usuario.papel}</p>
      </div>
      {extraPerfil}
      {acaoSair && (
        <BotaoSair acao={acaoSair} rotulo={rotuloSair} comIcone className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-texto-suave hover:bg-fundo" />
      )}
    </div>
  );

  // Trocar usuário à vista no topo do celular (os dois visuais). Sem folga (tela estreita ou
  // com o botão voltar), fica só o ícone; o nome completo segue para leitor de tela.
  const semFolga = "max-[379px]:sr-only [body:has(#voltar-flutuante)_&]:max-[399px]:sr-only";
  const botaoTrocar = acaoSair && (
    <BotaoSair
      acao={acaoSair}
      rotulo={rotuloSair}
      rotuloVisivel={rotuloSair === "Sair" ? "Sair" : "Trocar"}
      classeRotulo={semFolga}
      comIcone
      tamanhoIcone={19}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap text-primaria-texto max-[379px]:px-0 [body:has(#voltar-flutuante)_&]:max-[399px]:px-0 ${moderno ? "vidro-flutuante" : "border border-borda-forte bg-superficie"}`}
    />
  );
  // Com menu inferior, o Mais abre o menu completo: o ☰ do topo não precisa repetir.
  const comMais = Boolean(abasInferior && abasInferior.length > 0);
  // Logo com o nome: em tela bem estreita com o botão voltar, fica só o símbolo (que já traz o nome).
  const classeNome = "[body:has(#voltar-flutuante)_&]:max-[379px]:hidden";

  // Perfil no topo do celular (os dois visuais): nome, papel, troca de visual e trocar usuário.
  const botaoPerfil = usuario && blocoUsuario && (
    <details className="group relative">
      <summary
        title="Perfil: visual do app e trocar usuário"
        className={`flex size-11 cursor-pointer list-none items-center justify-center rounded-xl [&::-webkit-details-marker]:hidden ${moderno ? "vidro-flutuante" : "border border-borda-forte bg-superficie"}`}
      >
        <span aria-hidden="true" className="caixa-icone flex size-8 items-center justify-center rounded-full text-[13px] font-bold">
          {iniciais(usuario.nome)}
        </span>
        <span className="sr-only">Perfil (visual do app e trocar usuário)</span>
      </summary>
      <div className={`absolute top-full right-0 z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] animate-entrar rounded-2xl p-4 ${moderno ? "vidro-flutuante vidro-denso" : "relevo border border-borda bg-superficie"}`}>
        {blocoUsuario}
      </div>
    </details>
  );

  // Menu inferior flutuante (celular), nos dois visuais: atalhos do perfil + Mais (abre o menu completo).
  // Moderno: vidro verde só com ícones. Clássico: cápsula sólida com o nome embaixo do ícone.
  const alternarMais = () => {
    setAberto((v) => !v);
    if (!moderno) window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const barraAtalhos = abasInferior && abasInferior.length > 0 && (
    <nav
      aria-label="Atalhos"
      className={`fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md p-1.5 print:hidden lg:hidden ${moderno ? "vidro-verde rounded-full" : "relevo rounded-[28px] border border-borda-forte bg-superficie"}`}
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${abasInferior.length + 1}, minmax(0, 1fr))` }}>
        {abasInferior.map((aba, i) => {
          const ativo = !aberto && estaAtivo(rota, aba.href, i === 0 || aba.href === "/painel");
          return (
            <li key={aba.slug}>
              <Link
                href={aba.href}
                aria-current={ativo ? "page" : undefined}
                title={aba.rotulo}
                className={moderno
                  ? `flex h-14 items-center justify-center rounded-full transition-colors duration-200 ${ativo ? "pilula-ativa" : "text-texto hover:bg-superficie/40"}`
                  : `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 text-center text-xs leading-tight transition-colors duration-200 ${ativo ? "fundo-selecao font-bold" : "text-texto-suave hover:text-texto"}`}
              >
                <Icone nome={aba.icone} size={moderno ? 26 : 22} strokeWidth={ativo ? 2.4 : 1.9} />
                <span className={moderno ? "sr-only" : undefined}>{aba.rotulo}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls="menu-principal"
            onClick={alternarMais}
            title="Mais"
            className={moderno
              ? `flex h-14 w-full items-center justify-center rounded-full transition-colors duration-200 ${aberto ? "pilula-ativa" : "text-texto hover:bg-superficie/40"}`
              : `flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 text-xs leading-tight transition-colors duration-200 ${aberto ? "fundo-selecao font-bold" : "text-texto-suave hover:text-texto"}`}
          >
            <Ellipsis aria-hidden="true" size={moderno ? 26 : 22} strokeWidth={aberto ? 2.4 : 1.9} />
            <span className={moderno ? "sr-only" : undefined}>Mais</span>
          </button>
        </li>
      </ul>
    </nav>
  );

  if (!moderno) {
    return (
      <>
      <aside className="print:hidden border-b border-borda bg-superficie lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <header className="flex items-center justify-between gap-2 px-4 py-3 lg:px-5 lg:pt-6 lg:pb-4 [body:has(#voltar-flutuante)_&]:max-lg:pl-15">
          <Link href="/painel" className="flex min-h-11 shrink-0 items-center rounded-lg">
            <Marca marca={marca} classeNome={classeNome} />
          </Link>
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {botaoTrocar}
            {botaoPerfil}
            {!comMais && <button
              type="button"
              className="flex min-h-11 items-center gap-2 rounded-lg border border-borda-forte px-3 font-semibold"
              aria-expanded={aberto}
              aria-controls="menu-principal"
              onClick={() => setAberto((v) => !v)}
            >
              {aberto ? <X aria-hidden="true" size={18} /> : <Menu aria-hidden="true" size={18} />}
              <span className="max-[420px]:sr-only">Menu</span>
            </button>}
          </div>
        </header>
        <nav id="menu-principal" aria-label="Menu principal" className={`${aberto ? "block" : "hidden"} px-3 pb-4 lg:block`}>
          {itensMenu}
          {blocoUsuario && <div className="mt-4 border-t border-borda px-3 pt-4">{blocoUsuario}</div>}
          <p className="px-3 pt-6 text-xs text-texto-suave">Plataforma Albedo</p>
        </nav>
      </aside>
      {barraAtalhos}
      </>
    );
  }

  return (
    <>
      <aside className="print:hidden max-lg:sticky max-lg:top-0 max-lg:z-40 lg:sticky lg:top-0 lg:h-dvh lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-borda lg:bg-superficie/80 lg:backdrop-blur-xl">
        <header className="flex items-center gap-3 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 max-lg:vidro-flutuante max-lg:rounded-none max-lg:border-x-0 max-lg:border-t-0 lg:flex-col lg:items-start lg:gap-1 lg:px-5 lg:pt-6 lg:pb-4 [body:has(#voltar-flutuante)_&]:max-lg:pl-15">
          <Link href="/painel" className="flex min-h-11 shrink-0 items-center rounded-lg">
            <Marca marca={marca} tamanho={40} classeNome={classeNome} />
          </Link>
          {/* Subtítulo só com folga: some em tela estreita e quando o botão voltar ocupa o canto. */}
          <span className="hidden min-w-0 border-l border-borda-forte pl-3 text-[13px] leading-tight font-medium text-primaria-texto min-[520px]:block lg:border-0 lg:pl-0 lg:text-xs lg:text-texto-suave [body:has(#voltar-flutuante)_&]:max-lg:hidden">
            {subtitulo}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-2 lg:hidden">
            {botaoTrocar}
            {!comMais && <button
              type="button"
              className="vidro-flutuante flex size-11 items-center justify-center rounded-xl"
              aria-expanded={aberto}
              aria-controls="menu-principal"
              aria-label={aberto ? "Fechar menu" : "Abrir menu"}
              onClick={() => setAberto((v) => !v)}
            >
              {aberto ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
            </button>}
            {botaoPerfil}
          </div>
        </header>
        <nav
          id="menu-principal"
          aria-label="Menu principal"
          className={`${aberto ? "max-lg:vidro-flutuante max-lg:fixed max-lg:inset-x-3 max-lg:top-[calc(4.5rem+env(safe-area-inset-top))] max-lg:bottom-[calc(6rem+env(safe-area-inset-bottom))] max-lg:z-40 max-lg:animate-entrar max-lg:overflow-y-auto max-lg:rounded-3xl max-lg:p-2" : "max-lg:hidden"} px-3 pb-4`}
        >
          {itensMenu}
          {blocoUsuario && <div className="mt-4 border-t border-borda px-3 pt-4">{blocoUsuario}</div>}
          <p className="px-3 pt-6 text-xs text-texto-suave">Plataforma Albedo</p>
        </nav>
      </aside>
      {barraAtalhos}
    </>
  );
}
