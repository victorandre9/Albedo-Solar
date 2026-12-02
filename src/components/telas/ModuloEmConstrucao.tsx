import { Construction } from "lucide-react";
import type { ItemMenu } from "@/lib/navegacao";
import { Selo } from "@/components/ui/primitivos";

export function ModuloEmConstrucao({ modulo }: { modulo: ItemMenu }) {
  return (
    <section className="rounded-2xl border border-dashed border-borda-forte bg-superficie p-6 sm:p-8">
      <Construction aria-hidden="true" className="text-texto-suave" size={28} />
      <h1 className="mt-3 text-2xl font-extrabold">{modulo.rotulo}</h1>
      <p className="mt-2 max-w-prose text-texto-suave">{modulo.descricao}</p>
      <p className="mt-4">
        <Selo tom="secundaria">Previsto para a Fase {modulo.fase}</Selo>
      </p>
    </section>
  );
}
