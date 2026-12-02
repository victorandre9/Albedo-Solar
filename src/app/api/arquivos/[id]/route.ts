import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { lerArquivo } from "@/servicos/arquivos";

/** Foto ou assinatura: só para usuário logado da mesma empresa. */
export async function GET(_req: Request, { params }: RouteContext<"/api/arquivos/[id]">) {
  const ctx = await carregarContexto((await auth())?.user?.id ?? "");
  if (!ctx) return new Response("Não autorizado", { status: 401 });
  const { id } = await params;
  const a = await lerArquivo(ctx, id);
  if (!a) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(a.dados), {
    headers: {
      "Content-Type": a.tipo,
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
