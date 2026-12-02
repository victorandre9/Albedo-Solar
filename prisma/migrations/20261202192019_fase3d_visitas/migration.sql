-- CreateEnum
CREATE TYPE "StatusVisita" AS ENUM ('AGENDADA', 'FEITA', 'CANCELADA');

-- CreateTable
CREATE TABLE "Visita" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "vendedorId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "agendadaPara" TIMESTAMP(3) NOT NULL,
    "objetivo" TEXT NOT NULL,
    "status" "StatusVisita" NOT NULL DEFAULT 'AGENDADA',
    "checkinEm" TIMESTAMP(3),
    "checkinLat" DOUBLE PRECISION,
    "checkinLng" DOUBLE PRECISION,
    "checkinPrecisao" DOUBLE PRECISION,
    "checkoutEm" TIMESTAMP(3),
    "resultado" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Visita_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Visita_empresaId_vendedorId_agendadaPara_idx" ON "Visita"("empresaId", "vendedorId", "agendadaPara");

-- AddForeignKey
ALTER TABLE "Visita" ADD CONSTRAINT "Visita_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visita" ADD CONSTRAINT "Visita_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Visita" ADD CONSTRAINT "Visita_imovelId_fkey" FOREIGN KEY ("imovelId") REFERENCES "Imovel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
