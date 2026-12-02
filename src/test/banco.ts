import { prisma } from "@/lib/db";

/** Apaga todos os dados entre testes (mantém o schema). */
export async function limparBanco() {
  const tabelas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tabelas.length === 0) return;
  const lista = tabelas.map((t) => `"public"."${t.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE ${lista} RESTART IDENTITY CASCADE`);
}

let n = 0;
export async function criarEmpresa(nome = "Empresa Teste") {
  n += 1;
  return prisma.empresa.create({ data: { nome, slug: `empresa-${n}-${Date.now()}` } });
}
