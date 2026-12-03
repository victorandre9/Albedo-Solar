-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "metaChegadaNoPrazoPct" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN     "minutosMetaDespacho" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "toleranciaAtrasoMin" INTEGER NOT NULL DEFAULT 15;
