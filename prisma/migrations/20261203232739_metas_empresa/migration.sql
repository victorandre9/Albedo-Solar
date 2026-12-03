-- CreateEnum
CREATE TYPE "IndicadorEmpresa" AS ENUM ('RECEITA', 'MARGEM', 'RECORRENTE', 'DESPESAS', 'DESPERDICIO', 'RETRABALHO', 'COMBUSTIVEL');

-- CreateTable
CREATE TABLE "MetaEmpresa" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "indicador" "IndicadorEmpresa" NOT NULL,
    "valor" INTEGER NOT NULL,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MetaEmpresa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MetaEmpresa_empresaId_mes_indicador_key" ON "MetaEmpresa"("empresaId", "mes", "indicador");
