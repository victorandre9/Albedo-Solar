-- CreateEnum
CREATE TYPE "TipoFerramenta" AS ENUM ('FERRAMENTA', 'INSTRUMENTO');

-- CreateEnum
CREATE TYPE "EstadoItem" AS ENUM ('BOM', 'AVARIADO', 'MANUTENCAO', 'PERDIDO', 'BAIXADO');

-- CreateEnum
CREATE TYPE "SituacaoBem" AS ENUM ('ATIVO', 'BAIXA_SOLICITADA', 'BAIXADO');

-- CreateTable
CREATE TABLE "Ferramenta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "TipoFerramenta" NOT NULL DEFAULT 'FERRAMENTA',
    "numeroSerie" TEXT,
    "estado" "EstadoItem" NOT NULL DEFAULT 'BOM',
    "responsavelId" TEXT,
    "calibravel" BOOLEAN NOT NULL DEFAULT false,
    "calibracaoValidaAte" TIMESTAMP(3),
    "certificado" TEXT,
    "observacoes" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ferramenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CautelaFerramenta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "ferramentaId" TEXT NOT NULL,
    "tecnicoId" TEXT NOT NULL,
    "retiradaEm" TIMESTAMP(3) NOT NULL,
    "assinaturaId" TEXT,
    "devolvidaEm" TIMESTAMP(3),
    "estadoDevolucao" "EstadoItem",
    "ocorrencia" TEXT,

    CONSTRAINT "CautelaFerramenta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Calibracao" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "ferramentaId" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL,
    "validaAte" TIMESTAMP(3) NOT NULL,
    "certificado" TEXT,
    "laboratorio" TEXT,
    "registradoPor" TEXT NOT NULL,

    CONSTRAINT "Calibracao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT,
    "responsavelId" TEXT,
    "local" TEXT,
    "valorAquisicaoCentavos" INTEGER,
    "dataAquisicao" TIMESTAMP(3),
    "situacao" "SituacaoBem" NOT NULL DEFAULT 'ATIVO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoBem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "bemId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "detalhe" TEXT NOT NULL,
    "valorCentavos" INTEGER,
    "usuarioId" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoBem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Ferramenta_empresaId_responsavelId_idx" ON "Ferramenta"("empresaId", "responsavelId");

-- CreateIndex
CREATE UNIQUE INDEX "Ferramenta_empresaId_codigo_key" ON "Ferramenta"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "CautelaFerramenta_empresaId_tecnicoId_devolvidaEm_idx" ON "CautelaFerramenta"("empresaId", "tecnicoId", "devolvidaEm");

-- CreateIndex
CREATE INDEX "Calibracao_empresaId_ferramentaId_idx" ON "Calibracao"("empresaId", "ferramentaId");

-- CreateIndex
CREATE UNIQUE INDEX "Bem_empresaId_codigo_key" ON "Bem"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "EventoBem_bemId_em_idx" ON "EventoBem"("bemId", "em");

-- AddForeignKey
ALTER TABLE "CautelaFerramenta" ADD CONSTRAINT "CautelaFerramenta_ferramentaId_fkey" FOREIGN KEY ("ferramentaId") REFERENCES "Ferramenta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoBem" ADD CONSTRAINT "EventoBem_bemId_fkey" FOREIGN KEY ("bemId") REFERENCES "Bem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
