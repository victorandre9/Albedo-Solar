import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { processarEventoCampo, type EventoCampoEntrada } from "@/servicos/campo";
import { ErroDominio } from "@/servicos/erros";
import { limitar } from "@/lib/auth/limite";

/**
 * Recebe ações do app de campo (inclusive as que ficaram guardadas sem sinal).
 * 200 = aplicado ou já recebido; 422 = recusado (não adianta reenviar); 401/5xx = tentar depois.
 */
export async function POST(req: Request) {
  const ctx = await carregarContexto((await auth())?.user?.id ?? "");
  if (!ctx) return Response.json({ erro: "Faça login novamente para enviar." }, { status: 401 });
  // Corpo grande demais é recusado antes de ler (foto comprimida tem bem menos que isso).
  if (Number(req.headers.get("content-length") ?? 0) > 1_500_000) return Response.json({ erro: "Envio grande demais." }, { status: 413 });
  if (!(await limitar(`campo:${ctx.usuarioId}`, 400))) return Response.json({ erro: "Muitos envios. Aguarde alguns minutos." }, { status: 429 });
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return Response.json({ erro: "Envio inválido." }, { status: 422 });
  }
  try {
    const r = await processarEventoCampo(ctx, corpo as EventoCampoEntrada);
    return Response.json({ resultado: r });
  } catch (e) {
    if (e instanceof ErroDominio) return Response.json({ erro: e.message }, { status: e.codigo === "NAO_ENCONTRADO" ? 404 : 422 });
    console.error(e);
    return Response.json({ erro: "Falha ao salvar. Uma nova tentativa será feita automaticamente." }, { status: 500 });
  }
}
