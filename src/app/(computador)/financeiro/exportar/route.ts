import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { podeAcessarModulo } from "@/lib/permissoes";
import { lerPeriodo } from "@/lib/periodo";
import { exportarCsv } from "@/servicos/financeiro";
import { ErroDominio } from "@/servicos/erros";

/** Planilha do resultado gerencial do período (CSV para Excel em português). */
export async function GET(req: Request) {
  const ctx = await carregarContexto((await auth())?.user?.id ?? "");
  if (!ctx) return new Response("Não autorizado", { status: 401 });
  if (!podeAcessarModulo(ctx.perfis, "financeiro")) return new Response("Não encontrado", { status: 404 });
  const u = new URL(req.url);
  const p = lerPeriodo({ p: u.searchParams.get("p") ?? undefined, de: u.searchParams.get("de") ?? undefined, ate: u.searchParams.get("ate") ?? undefined });
  try {
    const csv = await exportarCsv(ctx, p.de, p.ate);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="albedo-gerencial-${p.deIso}-a-${p.ateIso}.csv"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    if (e instanceof ErroDominio) return new Response(e.message, { status: e.codigo === "PROIBIDO" ? 403 : 400 });
    throw e;
  }
}
