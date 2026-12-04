"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ItemMenu } from "@/lib/navegacao";
import { Icone } from "@/components/ui/Icone";
import { estaAtivo } from "./ativo";

/**
 * Menu principal do app: travado no rodapé da tela (não rola com o conteúdo).
 * Moderno: flutua como uma cápsula de vidro, com o item ativo em verde de seleção.
 */
export function BarraInferior({ abas, rotulo }: { abas: ItemMenu[]; rotulo: string }) {
  const rota = usePathname();
  return (
    <nav
      aria-label={rotulo}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-borda bg-superficie pb-[env(safe-area-inset-bottom)] sm:border-x moderno:vidro-flutuante moderno:inset-x-3 moderno:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] moderno:max-w-[26rem] moderno:rounded-[28px] moderno:pb-0"
    >
      <ul className="flex justify-around px-1 pt-1.5 pb-2 moderno:gap-0.5 moderno:p-1.5">
        {abas.map((aba, i) => {
          const ativo = estaAtivo(rota, aba.href, i === 0);
          return (
            <li key={aba.slug} className="flex-1">
              <Link
                href={aba.href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-xs leading-tight transition-colors duration-200 moderno:min-h-14 moderno:rounded-[22px] ${
                  ativo ? "font-bold text-primaria-texto moderno:fundo-selecao" : "text-texto-suave"
                }`}
              >
                <Icone nome={aba.icone} size={22} className={ativo ? "text-primaria moderno:text-primaria-texto" : undefined} />
                {aba.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
