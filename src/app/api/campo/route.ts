import { auth } from "@/auth";
import { carregarContexto } from "@/servicos/autenticacao";
import { processarEventoCampo, type EventoCampoEntrada } from "@/servicos/campo";
import { ErroDominio } from "@/servicos/erros";

/**
 * Recebe ações do app de campo (inclusive as que ficaram guardadas sem sinal).
 * 200 = aplicado ou já recebido; 422 = recusado (não adianta reenviar); 401/5xx = tentar depois.
 */
export async function POST(req: Request) {
  const ctx = await carregarContexto((await auth())?.user?.id ?? "");
  if (!ctx) return Response.json({ erro: "Entre de novo para enviar." }, { status: 401 });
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
    return Response.json({ erro: "Falha ao salvar. Vai tentar de novo." }, { status: 500 });
  }
}
