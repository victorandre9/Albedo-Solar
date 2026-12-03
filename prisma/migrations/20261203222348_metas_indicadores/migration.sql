-- CreateEnum
CREATE TYPE "IndicadorMeta" AS ENUM ('VISITAS', 'PROPOSTAS', 'CONTRATOS', 'AGENDAMENTOS', 'OS_CONCLUIDAS', 'LAUDOS');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "toleranciaRitmoPct" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "Visita" ADD COLUMN     "agendadaPorId" TEXT;

-- CreateTable
CREATE TABLE "MetaIndicador" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "indicador" "IndicadorMeta" NOT NULL,
    "valor" INTEGER NOT NULL,

    CONSTRAINT "MetaIndicador_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MetaIndicador_empresaId_mes_idx" ON "MetaIndicador"("empresaId", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "MetaIndicador_usuarioId_mes_indicador_key" ON "MetaIndicador"("usuarioId", "mes", "indicador");

-- CreateIndex
CREATE INDEX "Visita_empresaId_agendadaPorId_criadaEm_idx" ON "Visita"("empresaId", "agendadaPorId", "criadaEm");

-- AddForeignKey
ALTER TABLE "MetaIndicador" ADD CONSTRAINT "MetaIndicador_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visita" ADD CONSTRAINT "Visita_agendadaPorId_fkey" FOREIGN KEY ("agendadaPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
