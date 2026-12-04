import { mesesAte } from "@/lib/metas-calculo";

/** "Dezembro de 2026": mês é nome próprio na tela, sempre com inicial maiúscula. */
export function rotuloMes(m: string) {
  const t = new Date(`${m}-15T12:00:00-03:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Escolha de mês com nomes escritos por nós (o seletor nativo do navegador mostra o mês em minúsculo). */
export function SeletorMes({ mes, id = "mes", nome = "mes" }: { mes: string; id?: string; nome?: string }) {
  // Do mais novo ao mais antigo: 3 meses à frente do escolhido até 3 anos para trás.
  const meses = mesesAte(avancar(mes, 3), 40).reverse();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">Mês</label>
      <select id={id} name={nome} defaultValue={mes} className="mt-1 block min-h-11 rounded-xl border border-borda-forte bg-superficie px-3">
        {meses.map((m) => <option key={m} value={m}>{rotuloMes(m)}</option>)}
      </select>
    </div>
  );
}

function avancar(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
