-- AlterTable
ALTER TABLE "Contrato" ADD COLUMN     "diaVisita" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "pausas" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "suspensoEm" TIMESTAMP(3);
