-- CreateEnum
CREATE TYPE "SituacaoVeiculo" AS ENUM ('ATIVO', 'MANUTENCAO', 'INATIVO');

-- CreateEnum
CREATE TYPE "TipoManutencao" AS ENUM ('REVISAO', 'CORRETIVA', 'AVARIA', 'MULTA', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoLocal" AS ENUM ('ALMOXARIFADO', 'VEICULO');

-- CreateEnum
CREATE TYPE "TipoMovimento" AS ENUM ('ENTRADA', 'SAIDA_OS', 'TRANSFERENCIA', 'AJUSTE');

-- CreateTable
CREATE TABLE "Veiculo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "placa" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "ano" INTEGER,
    "kmAtual" INTEGER NOT NULL DEFAULT 0,
    "situacao" "SituacaoVeiculo" NOT NULL DEFAULT 'ATIVO',
    "bloqueado" BOOLEAN NOT NULL DEFAULT false,
    "motivoBloqueio" TEXT,
    "vencimentoLicenciamento" TIMESTAMP(3),
    "vencimentoSeguro" TIMESTAMP(3),
    "proximaRevisaoKm" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Veiculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeloChecklistItem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "critico" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ModeloChecklistItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChecklistVeiculo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "veiculoId" TEXT NOT NULL,
    "tecnicoId" TEXT NOT NULL,
    "km" INTEGER NOT NULL,
    "respostas" JSONB NOT NULL,
    "aprovado" BOOLEAN NOT NULL,
    "fotosIds" TEXT[],
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChecklistVeiculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsoVeiculo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "veiculoId" TEXT NOT NULL,
    "tecnicoId" TEXT NOT NULL,
    "kmInicio" INTEGER NOT NULL,
    "kmFim" INTEGER,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3),

    CONSTRAINT "UsoVeiculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Abastecimento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "veiculoId" TEXT NOT NULL,
    "tecnicoId" TEXT NOT NULL,
    "km" INTEGER NOT NULL,
    "litros" DOUBLE PRECISION NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "fotoId" TEXT,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Abastecimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManutencaoVeiculo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "veiculoId" TEXT NOT NULL,
    "tipo" "TipoManutencao" NOT NULL,
    "descricao" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL,
    "km" INTEGER,
    "em" TIMESTAMP(3) NOT NULL,
    "registradoPor" TEXT NOT NULL,

    CONSTRAINT "ManutencaoVeiculo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocalEstoque" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "TipoLocal" NOT NULL,
    "veiculoId" TEXT,

    CONSTRAINT "LocalEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaldoEstoque" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "localId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minimo" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "SaldoEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimentoEstoque" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "tipo" "TipoMovimento" NOT NULL,
    "origemId" TEXT,
    "destinoId" TEXT,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "custoUnitCentavos" INTEGER,
    "notaReferencia" TEXT,
    "osId" TEXT,
    "motivo" TEXT,
    "usuarioId" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimentoEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Veiculo_empresaId_placa_key" ON "Veiculo"("empresaId", "placa");

-- CreateIndex
CREATE INDEX "ModeloChecklistItem_empresaId_tipo_idx" ON "ModeloChecklistItem"("empresaId", "tipo");

-- CreateIndex
CREATE INDEX "ChecklistVeiculo_empresaId_veiculoId_em_idx" ON "ChecklistVeiculo"("empresaId", "veiculoId", "em");

-- CreateIndex
CREATE INDEX "UsoVeiculo_empresaId_tecnicoId_fim_idx" ON "UsoVeiculo"("empresaId", "tecnicoId", "fim");

-- CreateIndex
CREATE INDEX "UsoVeiculo_empresaId_veiculoId_inicio_idx" ON "UsoVeiculo"("empresaId", "veiculoId", "inicio");

-- CreateIndex
CREATE INDEX "Abastecimento_empresaId_veiculoId_em_idx" ON "Abastecimento"("empresaId", "veiculoId", "em");

-- CreateIndex
CREATE INDEX "ManutencaoVeiculo_empresaId_veiculoId_em_idx" ON "ManutencaoVeiculo"("empresaId", "veiculoId", "em");

-- CreateIndex
CREATE UNIQUE INDEX "LocalEstoque_veiculoId_key" ON "LocalEstoque"("veiculoId");

-- CreateIndex
CREATE INDEX "LocalEstoque_empresaId_idx" ON "LocalEstoque"("empresaId");

-- CreateIndex
CREATE INDEX "SaldoEstoque_empresaId_itemId_idx" ON "SaldoEstoque"("empresaId", "itemId");

-- CreateIndex
CREATE UNIQUE INDEX "SaldoEstoque_localId_itemId_key" ON "SaldoEstoque"("localId", "itemId");

-- CreateIndex
CREATE INDEX "MovimentoEstoque_empresaId_itemId_em_idx" ON "MovimentoEstoque"("empresaId", "itemId", "em");

-- AddForeignKey
ALTER TABLE "SaldoEstoque" ADD CONSTRAINT "SaldoEstoque_localId_fkey" FOREIGN KEY ("localId") REFERENCES "LocalEstoque"("id") ON DELETE CASCADE ON UPDATE CASCADE;
