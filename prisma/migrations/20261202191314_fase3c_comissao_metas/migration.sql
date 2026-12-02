-- CreateEnum
CREATE TYPE "TipoVendedor" AS ENUM ('INTERNO', 'EXTERNO');

-- CreateEnum
CREATE TYPE "MarcoComissao" AS ENUM ('CONTRATO', 'PAGAMENTO', 'CONCLUSAO');

-- CreateEnum
CREATE TYPE "StatusParcela" AS ENUM ('PREVISTA', 'LIBERADA', 'PAGA', 'CANCELADA', 'ESTORNO');

-- AlterTable
ALTER TABLE "Orcamento" ADD COLUMN     "concluidoEm" TIMESTAMP(3),
ADD COLUMN     "pagamentoEm" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RegraComissao" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipoVendedor" "TipoVendedor" NOT NULL,
    "linhaId" TEXT,
    "percentual" DOUBLE PRECISION NOT NULL,
    "percContrato" INTEGER NOT NULL DEFAULT 30,
    "percPagamento" INTEGER NOT NULL DEFAULT 40,
    "percConclusao" INTEGER NOT NULL DEFAULT 30,

    CONSTRAINT "RegraComissao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComissaoParcela" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "orcamentoId" TEXT NOT NULL,
    "vendedorId" TEXT NOT NULL,
    "marco" "MarcoComissao" NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "status" "StatusParcela" NOT NULL DEFAULT 'PREVISTA',
    "liberadaEm" TIMESTAMP(3),
    "pagaEm" TIMESTAMP(3),
    "estornoDeId" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComissaoParcela_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "vendedorId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,

    CONSTRAINT "Meta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RegraComissao_empresaId_tipoVendedor_idx" ON "RegraComissao"("empresaId", "tipoVendedor");

-- CreateIndex
CREATE INDEX "ComissaoParcela_empresaId_vendedorId_status_idx" ON "ComissaoParcela"("empresaId", "vendedorId", "status");

-- CreateIndex
CREATE INDEX "ComissaoParcela_orcamentoId_idx" ON "ComissaoParcela"("orcamentoId");

-- CreateIndex
CREATE INDEX "Meta_empresaId_mes_idx" ON "Meta"("empresaId", "mes");

-- CreateIndex
CREATE UNIQUE INDEX "Meta_vendedorId_mes_key" ON "Meta"("vendedorId", "mes");

-- AddForeignKey
ALTER TABLE "ComissaoParcela" ADD CONSTRAINT "ComissaoParcela_orcamentoId_fkey" FOREIGN KEY ("orcamentoId") REFERENCES "Orcamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComissaoParcela" ADD CONSTRAINT "ComissaoParcela_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meta" ADD CONSTRAINT "Meta_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
