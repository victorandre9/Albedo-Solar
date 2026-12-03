-- CreateEnum
CREATE TYPE "TipoLaudo" AS ENUM ('SPDA', 'TERMOGRAFIA', 'NR10_PRONTUARIO', 'ATERRAMENTO', 'INSTALACOES', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusLaudo" AS ENUM ('RASCUNHO', 'EMITIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "Conclusao" AS ENUM ('CONFORME', 'CONFORME_COM_RESSALVAS', 'NAO_CONFORME');

-- CreateEnum
CREATE TYPE "TipoArt" AS ENUM ('OBRA_SERVICO', 'MULTIPLA', 'CARGO_FUNCAO');

-- CreateEnum
CREATE TYPE "StatusArt" AS ENUM ('REGISTRADA', 'BAIXADA', 'CANCELADA');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroLaudo" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "Laudo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "tipo" "TipoLaudo" NOT NULL,
    "titulo" TEXT NOT NULL,
    "status" "StatusLaudo" NOT NULL DEFAULT 'RASCUNHO',
    "responsavelId" TEXT NOT NULL,
    "dataInspecao" TIMESTAMP(3) NOT NULL,
    "checklist" JSONB NOT NULL DEFAULT '[]',
    "medicoes" JSONB NOT NULL DEFAULT '[]',
    "fotoIds" TEXT[],
    "conclusao" "Conclusao",
    "parecer" TEXT,
    "recomendacoes" TEXT,
    "valorCentavos" INTEGER NOT NULL DEFAULT 0,
    "itemCatalogoId" TEXT,
    "emitidoEm" TIMESTAMP(3),
    "validoAte" TIMESTAMP(3),
    "artId" TEXT,
    "osId" TEXT,
    "renovacaoDeId" TEXT,
    "propostaRenovacaoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Laudo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Art" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "tipo" "TipoArt" NOT NULL DEFAULT 'OBRA_SERVICO',
    "responsavelId" TEXT NOT NULL,
    "clienteId" TEXT,
    "projetoId" TEXT,
    "descricao" TEXT NOT NULL,
    "registradaEm" TIMESTAMP(3) NOT NULL,
    "valorTaxaCentavos" INTEGER,
    "status" "StatusArt" NOT NULL DEFAULT 'REGISTRADA',
    "baixadaEm" TIMESTAMP(3),
    "arquivoId" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Art_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Laudo_empresaId_status_validoAte_idx" ON "Laudo"("empresaId", "status", "validoAte");

-- CreateIndex
CREATE UNIQUE INDEX "Laudo_empresaId_numero_key" ON "Laudo"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "Art_empresaId_status_idx" ON "Art"("empresaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Art_empresaId_numero_key" ON "Art"("empresaId", "numero");
