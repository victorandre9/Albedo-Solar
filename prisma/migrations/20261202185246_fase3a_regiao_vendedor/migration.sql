-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "bairros" TEXT[],
ADD COLUMN     "recebeLeads" BOOLEAN NOT NULL DEFAULT true;
