"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ItemMenu } from "@/lib/navegacao";
import { Icone } from "@/components/ui/Icone";
import { estaAtivo } from "./ativo";

/** Menu principal do app: travado no rodapé da tela (não rola com o conteúdo). */
export function BarraInferior({ abas, rotulo }: { abas: ItemMenu[]; rotulo: string }) {
  const rota = usePathname();
  return (
    <nav
      aria-label={rotulo}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-borda bg-superficie pb-[env(safe-area-inset-bottom)] sm:border-x"
    >
      <ul className="flex justify-around px-1 pt-1.5 pb-2">
        {abas.map((aba, i) => {
          const ativo = estaAtivo(rota, aba.href, i === 0);
          return (
            <li key={aba.slug} className="flex-1">
              <Link
                href={aba.href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-center text-xs leading-tight ${
                  ativo ? "font-bold text-primaria-texto" : "text-texto-suave"
                }`}
              >
                <Icone nome={aba.icone} size={22} className={ativo ? "text-primaria" : undefined} />
                {aba.rotulo}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
