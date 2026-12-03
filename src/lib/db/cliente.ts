import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

function criarCliente() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL não configurada. Veja .env.example.");
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 10, idleTimeoutMillis: 5 * 60_000 }) });
}

const global = globalThis as unknown as { __albedoPrisma?: PrismaClient };

/**
 * Cliente sem escopo. Use só para dados globais (empresa, login) e em seeds/testes.
 * Para dados de negócio use dbDaEmpresa(empresaId).
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_alvo, prop) {
    global.__albedoPrisma ??= criarCliente();
    const valor = Reflect.get(global.__albedoPrisma, prop);
    return typeof valor === "function" ? valor.bind(global.__albedoPrisma) : valor;
  },
});

