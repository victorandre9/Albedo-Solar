-- AlterTable
ALTER TABLE "Orcamento" ADD COLUMN     "notasInternas" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ComissaoParcela_estornoDeId_key" ON "ComissaoParcela"("estornoDeId");

