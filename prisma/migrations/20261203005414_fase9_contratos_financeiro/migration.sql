-- CreateEnum
CREATE TYPE "StatusContrato" AS ENUM ('ATIVO', 'SUSPENSO', 'ENCERRADO');

-- CreateEnum
CREATE TYPE "TipoLancamento" AS ENUM ('RECEITA', 'DESPESA');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroContrato" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "OrdemServico" ADD COLUMN     "contratoId" TEXT;

-- CreateTable
CREATE TABLE "Contrato" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "linhaId" TEXT,
    "titulo" TEXT NOT NULL,
    "escopo" TEXT NOT NULL,
    "valorMensalCentavos" INTEGER NOT NULL DEFAULT 0,
    "intervaloMeses" INTEGER NOT NULL DEFAULT 1,
    "duracaoVisitaMin" INTEGER NOT NULL DEFAULT 120,
    "tecnicoId" TEXT,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3),
    "proximaVisita" TIMESTAMP(3) NOT NULL,
    "status" "StatusContrato" NOT NULL DEFAULT 'ATIVO',
    "encerradoEm" TIMESTAMP(3),
    "motivo" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lancamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "TipoLancamento" NOT NULL,
    "categoria" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "competencia" TIMESTAMP(3) NOT NULL,
    "vencimento" TIMESTAMP(3),
    "pagoEm" TIMESTAMP(3),
    "linhaId" TEXT,
    "clienteId" TEXT,
    "referencia" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "canceladoEm" TIMESTAMP(3),

    CONSTRAINT "Lancamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Contrato_empresaId_status_proximaVisita_idx" ON "Contrato"("empresaId", "status", "proximaVisita");

-- CreateIndex
CREATE UNIQUE INDEX "Contrato_empresaId_numero_key" ON "Contrato"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "Lancamento_empresaId_competencia_idx" ON "Lancamento"("empresaId", "competencia");

-- CreateIndex
CREATE INDEX "Lancamento_empresaId_tipo_pagoEm_idx" ON "Lancamento"("empresaId", "tipo", "pagoEm");
