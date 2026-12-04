"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { BotaoSair } from "@/components/telas/BotaoSair";
import type { ItemMenu } from "@/lib/navegacao";
import type { Tema } from "@/lib/tema/tema";
import { Icone } from "@/components/ui/Icone";
import { Marca } from "./Marca";
import { estaAtivo } from "./ativo";

export type GrupoMenu = { grupo?: string; itens: ItemMenu[] };

export function MenuLateral({
  marca,
  grupos,
  usuario,
  acaoSair,
  rotuloSair = "Sair",
}: {
  marca: Tema["marca"];
  grupos: GrupoMenu[];
  usuario?: { nome: string; papel: string };
  acaoSair?: () => Promise<void>;
  /** "Trocar usuário" na demonstração; também fica visível no topo do celular. */
  rotuloSair?: string;
}) {
  const rota = usePathname();
  const [aberto, setAberto] = useState(false);

  return (
    <aside className="print:hidden border-b border-borda bg-superficie lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between px-4 py-3 lg:px-5 lg:pt-6 lg:pb-4 [body:has(#voltar-flutuante)_&]:max-lg:pl-15">
        <Link href="/painel" className="flex min-h-11 items-center rounded-lg">
          <Marca marca={marca} />
        </Link>
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
        {acaoSair && rotuloSair !== "Sair" && (
          <BotaoSair acao={acaoSair} rotulo={rotuloSair} className="flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold whitespace-nowrap text-primaria-texto underline" />
        )}
        <button
          type="button"
          className="flex min-h-11 items-center gap-2 rounded-lg border border-borda-forte px-3 font-semibold"
          aria-expanded={aberto}
          aria-controls="menu-principal"
          onClick={() => setAberto((v) => !v)}
        >
          {aberto ? <X aria-hidden="true" size={18} /> : <Menu aria-hidden="true" size={18} />}
          <span className="max-[420px]:sr-only">Menu</span>
        </button>
        </div>
      </div>
      <nav
        id="menu-principal"
        aria-label="Menu principal"
        className={`${aberto ? "block" : "hidden"} px-3 pb-4 lg:block`}
      >
        {grupos.map((grupo, i) => (
          <div key={grupo.grupo ?? i} className="mb-1">
            {grupo.grupo && (
              <p className="px-3 pt-4 pb-1 text-xs font-semibold tracking-wider text-texto-suave uppercase">
                {grupo.grupo}
              </p>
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
                      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm ${
                        ativo
                          ? "relevo fundo-primaria-suave font-semibold text-primaria-texto"
                          : "text-texto hover:bg-fundo"
                      }`}
                    >
                      <Icone nome={item.icone} size={18} className={ativo ? "text-primaria" : "text-texto-suave"} />
                      {item.rotulo}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {usuario && (
          <div className="mt-4 border-t border-borda px-3 pt-4">
            <p className="text-sm font-semibold">{usuario.nome}</p>
            <p className="text-xs text-texto-suave">{usuario.papel}</p>
            {acaoSair && (
              <div className="mt-2">
                <BotaoSair acao={acaoSair} rotulo={rotuloSair} comIcone className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-texto-suave hover:bg-fundo" />
              </div>
            )}
          </div>
        )}
        <p className="px-3 pt-6 text-xs text-texto-suave">Plataforma Albedo</p>
      </nav>
    </aside>
  );
}
