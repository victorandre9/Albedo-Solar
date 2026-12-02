import type { Prisma } from "@/generated/prisma/client";

/** Ganchos da comissão (implementados na fase 3c). */
export async function aoAprovarOrcamento(_tx: Prisma.TransactionClient, _orcamentoId: string, _agora: Date) {}
export async function aoCancelarOrcamento(_tx: Prisma.TransactionClient, _orcamentoId: string, _agora: Date) {}
