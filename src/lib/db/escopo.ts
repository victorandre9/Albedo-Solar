import type { PrismaClient } from "@/generated/prisma/client";
import { prisma } from "./cliente";

/** Modelos sem empresaId (dados globais). Todo o resto é isolado por empresa. */
const MODELOS_GLOBAIS = new Set(["TentativaLogin"]);

const COM_WHERE = new Set([
  "findMany", "findFirst", "findFirstOrThrow", "findUnique", "findUniqueOrThrow",
  "count", "aggregate", "groupBy", "update", "updateMany", "updateManyAndReturn",
  "delete", "deleteMany", "upsert",
]);

type Args = Record<string, unknown> & { where?: Record<string, unknown>; data?: unknown; create?: unknown; update?: unknown };

function restringir(where: Record<string, unknown> | undefined, empresaId: string) {
  const existentes = where?.AND === undefined ? [] : [where.AND].flat();
  return { ...where, AND: [...existentes, { empresaId }] };
}

function comEmpresa(data: unknown, empresaId: string) {
  return Array.isArray(data) ? data.map((d) => ({ ...d, empresaId })) : { ...(data as object), empresaId };
}

/**
 * Cliente Prisma preso a uma empresa: toda leitura e escrita é filtrada por empresaId,
 * e toda criação grava o empresaId do escopo (o informado é ignorado).
 * Escritas aninhadas (create dentro de create) precisam informar empresaId.
 */
export function aplicarEscopo(base: PrismaClient, empresaId: string) {
  if (!empresaId) throw new Error("Escopo de empresa sem empresaId.");
  return base.$extends({
    name: "escopo-empresa",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (MODELOS_GLOBAIS.has(model)) return query(args);
          const a = { ...(args as Args) };
          if (model === "Empresa") {
            // No escopo, "empresa" é só a própria empresa (somente leitura por aqui).
            if (!operation.startsWith("find") && operation !== "count") throw new Error("Use o cliente global para alterar empresa.");
            a.where = { AND: [a.where ?? {}, { id: empresaId }] };
            return query(a as typeof args);
          }
          if (COM_WHERE.has(operation)) a.where = restringir(a.where, empresaId);
          if (operation === "create" || operation === "createMany" || operation === "createManyAndReturn") {
            a.data = comEmpresa(a.data, empresaId);
          }
          if (operation === "upsert") a.create = comEmpresa(a.create, empresaId);
          // Nunca mover registro de empresa numa atualização.
          if (operation.startsWith("update") && a.data && typeof a.data === "object") {
            const { empresaId: _ignorado, ...resto } = a.data as Record<string, unknown>;
            void _ignorado;
            a.data = resto;
          }
          if (operation === "upsert" && a.update && typeof a.update === "object") {
            const { empresaId: _i, ...resto } = a.update as Record<string, unknown>;
            void _i;
            a.update = resto;
          }
          return query(a as typeof args);
        },
      },
    },
  });
}

export type DbEmpresa = ReturnType<typeof aplicarEscopo>;

export function dbDaEmpresa(empresaId: string): DbEmpresa {
  return aplicarEscopo(prisma, empresaId);
}
