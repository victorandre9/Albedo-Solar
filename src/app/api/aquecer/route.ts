import { prisma } from "@/lib/db";

/** Acorda o banco (Neon dorme sem uso) e a função da Vercel antes do primeiro clique. Não devolve dados. */
export async function GET() {
  if (process.env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`select 1`;
    } catch {
      // aquecimento é só otimização; falha aqui não importa
    }
  }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
