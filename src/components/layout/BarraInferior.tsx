"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ItemMenu } from "@/lib/navegacao";
import { Icone } from "@/components/ui/Icone";
import { estaAtivo } from "./ativo";

/**
 * Menu principal do app: travado no rodapé da tela (não rola com o conteúdo).
 * Moderno: cápsula de vidro verde translúcida, só com ícones (o nome fica para leitor de tela)
 * e o item ativo numa pílula clara com aro.
 */
export function BarraInferior({ abas, rotulo }: { abas: ItemMenu[]; rotulo: string }) {
  const rota = usePathname();
  return (
    <nav
      aria-label={rotulo}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-borda bg-superficie pb-[env(safe-area-inset-bottom)] sm:border-x moderno:vidro-verde moderno:inset-x-3 moderno:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] moderno:max-w-md moderno:rounded-full moderno:pb-0"
    >
      <ul className="flex justify-around px-1 pt-1.5 pb-2 moderno:gap-0.5 moderno:p-1.5">
        {abas.map((aba, i) => {
          const ativo = estaAtivo(rota, aba.href, i === 0);
          return (
            <li key={aba.slug} className="flex-1">
              <Link
                href={aba.href}
                aria-current={ativo ? "page" : undefined}
                title={aba.rotulo}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-xs leading-tight transition-colors duration-200 moderno:h-14 moderno:rounded-full ${
                  ativo ? "font-bold text-primaria-texto moderno:pilula-ativa" : "text-texto-suave moderno:text-texto moderno:hover:bg-superficie/40"
                }`}
              >
                <Icone nome={aba.icone} size={22} strokeWidth={ativo ? 2.4 : 1.9} className={`moderno:size-[26px] ${ativo ? "text-primaria moderno:text-primaria-texto" : ""}`} />
                <span className="moderno:sr-only">{aba.rotulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
