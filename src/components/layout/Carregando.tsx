/** Esqueleto mostrado na hora do clique, enquanto a tela nova carrega. */
export function Carregando({ compacto = false }: { compacto?: boolean }) {
  return (
    <div role="status" aria-live="polite" className="flex animate-pulse flex-col gap-4 motion-reduce:animate-none">
      <span className="sr-only">Carregando…</span>
      <div className="h-8 w-2/3 max-w-sm rounded-lg bg-borda" />
      <div className="h-4 w-1/2 max-w-xs rounded bg-borda" />
      <div className={`grid gap-3 ${compacto ? "" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {Array.from({ length: compacto ? 3 : 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-2xl border border-borda bg-superficie" />
        ))}
      </div>
      <div className="h-64 rounded-2xl border border-borda bg-superficie" />
    </div>
  );
}
