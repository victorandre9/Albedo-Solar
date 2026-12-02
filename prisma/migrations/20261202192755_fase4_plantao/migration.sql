-- CreateEnum
CREATE TYPE "StatusChamado" AS ENUM ('ABERTO', 'DESPACHADO', 'A_CAMINHO', 'NO_LOCAL', 'RESOLVIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "Urgencia" AS ENUM ('EMERGENCIA', 'URGENTE', 'AGENDAR', 'CEMIG');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroChamado" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "Chamado" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "clienteId" TEXT,
    "imovelId" TEXT,
    "nomeContato" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,
    "bairro" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "sintoma" TEXT NOT NULL,
    "urgencia" "Urgencia" NOT NULL,
    "triagem" JSONB,
    "status" "StatusChamado" NOT NULL DEFAULT 'ABERTO',
    "atendenteId" TEXT NOT NULL,
    "tecnicoId" TEXT,
    "abertoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prazoChegada" TIMESTAMP(3) NOT NULL,
    "despachadoEm" TIMESTAMP(3),
    "aCaminhoEm" TIMESTAMP(3),
    "chegadaEm" TIMESTAMP(3),
    "chegadaLat" DOUBLE PRECISION,
    "chegadaLng" DOUBLE PRECISION,
    "resolvidoEm" TIMESTAMP(3),
    "solucao" TEXT,
    "canceladoEm" TIMESTAMP(3),
    "motivoCancelamento" TEXT,

    CONSTRAINT "Chamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EscalaPlantao" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tecnicoId" TEXT NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3) NOT NULL,
    "observacao" TEXT,
    "substituiuId" TEXT,
    "motivoTroca" TEXT,
    "criadoPorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EscalaPlantao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosicaoTecnico" (
    "tecnicoId" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "precisao" DOUBLE PRECISION,
    "em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PosicaoTecnico_pkey" PRIMARY KEY ("tecnicoId")
);

-- CreateIndex
CREATE INDEX "Chamado_empresaId_status_prazoChegada_idx" ON "Chamado"("empresaId", "status", "prazoChegada");

-- CreateIndex
CREATE INDEX "Chamado_empresaId_tecnicoId_status_idx" ON "Chamado"("empresaId", "tecnicoId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Chamado_empresaId_numero_key" ON "Chamado"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "EscalaPlantao_empresaId_inicio_fim_idx" ON "EscalaPlantao"("empresaId", "inicio", "fim");

-- CreateIndex
CREATE INDEX "PosicaoTecnico_empresaId_idx" ON "PosicaoTecnico"("empresaId");
