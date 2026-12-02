-- CreateEnum
CREATE TYPE "StatusOS" AS ENUM ('AGENDADA', 'EM_EXECUCAO', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoOS" AS ENUM ('ATENDIMENTO', 'INSTALACAO', 'MANUTENCAO', 'VISITA_TECNICA', 'LAUDO', 'RETORNO_GARANTIA');

-- CreateEnum
CREATE TYPE "MomentoFoto" AS ENUM ('ANTES', 'DEPOIS', 'OUTRO');

-- AlterTable
ALTER TABLE "Chamado" ADD COLUMN     "osId" TEXT;

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroOS" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "Arquivo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "dados" BYTEA NOT NULL,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Arquivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdemServico" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "tipo" "TipoOS" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "linhaId" TEXT,
    "tecnicoId" TEXT,
    "agendadaPara" TIMESTAMP(3),
    "duracaoMin" INTEGER NOT NULL DEFAULT 60,
    "status" "StatusOS" NOT NULL DEFAULT 'AGENDADA',
    "chamadoId" TEXT,
    "orcamentoId" TEXT,
    "osOrigemId" TEXT,
    "iniciadaEm" TIMESTAMP(3),
    "concluidaEm" TIMESTAMP(3),
    "relatorio" TEXT,
    "garantiaAte" TIMESTAMP(3),
    "assinaturaId" TEXT,
    "assinadoPorNome" TEXT,
    "canceladaEm" TIMESTAMP(3),
    "motivoCancelamento" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrdemServico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemOS" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "osId" TEXT NOT NULL,
    "itemCatalogoId" TEXT,
    "descricao" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "precoUnitCentavos" INTEGER NOT NULL DEFAULT 0,
    "custoUnitCentavos" INTEGER NOT NULL DEFAULT 0,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemOS_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FotoOS" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "osId" TEXT NOT NULL,
    "arquivoId" TEXT NOT NULL,
    "momento" "MomentoFoto" NOT NULL,
    "legenda" TEXT,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FotoOS_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoCampo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "recebidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoCampo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Arquivo_empresaId_idx" ON "Arquivo"("empresaId");

-- CreateIndex
CREATE INDEX "OrdemServico_empresaId_tecnicoId_agendadaPara_idx" ON "OrdemServico"("empresaId", "tecnicoId", "agendadaPara");

-- CreateIndex
CREATE INDEX "OrdemServico_empresaId_status_idx" ON "OrdemServico"("empresaId", "status");

-- CreateIndex
CREATE INDEX "OrdemServico_empresaId_clienteId_idx" ON "OrdemServico"("empresaId", "clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "OrdemServico_empresaId_numero_key" ON "OrdemServico"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "ItemOS_osId_idx" ON "ItemOS"("osId");

-- CreateIndex
CREATE INDEX "FotoOS_osId_idx" ON "FotoOS"("osId");

-- CreateIndex
CREATE INDEX "EventoCampo_empresaId_usuarioId_idx" ON "EventoCampo"("empresaId", "usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Chamado_osId_key" ON "Chamado"("osId");

-- AddForeignKey
ALTER TABLE "ItemOS" ADD CONSTRAINT "ItemOS_osId_fkey" FOREIGN KEY ("osId") REFERENCES "OrdemServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoOS" ADD CONSTRAINT "FotoOS_osId_fkey" FOREIGN KEY ("osId") REFERENCES "OrdemServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;
