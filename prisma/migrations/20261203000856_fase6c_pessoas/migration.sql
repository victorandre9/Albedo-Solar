-- CreateEnum
CREATE TYPE "TipoMarcacao" AS ENUM ('ENTRADA', 'SAIDA_INTERVALO', 'VOLTA_INTERVALO', 'SAIDA');

-- CreateEnum
CREATE TYPE "StatusCorrecao" AS ENUM ('PENDENTE', 'APROVADA', 'RECUSADA');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "jornadaDiariaMin" INTEGER NOT NULL DEFAULT 480,
ADD COLUMN     "percHoraExtra" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "treinamentosEscala" TEXT[] DEFAULT ARRAY['NR10']::TEXT[];

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "custoHoraCentavos" INTEGER;

-- CreateTable
CREATE TABLE "MarcacaoPonto" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" "TipoMarcacao" NOT NULL,
    "em" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "precisaoM" INTEGER,
    "origem" TEXT NOT NULL DEFAULT 'APP',
    "correcaoId" TEXT,
    "anuladaEm" TIMESTAMP(3),
    "anuladaPor" TEXT,
    "motivoAnulacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MarcacaoPonto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorrecaoPonto" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "tipo" "TipoMarcacao",
    "em" TIMESTAMP(3),
    "marcacaoId" TEXT,
    "justificativa" TEXT NOT NULL,
    "status" "StatusCorrecao" NOT NULL DEFAULT 'PENDENTE',
    "pedidoPor" TEXT NOT NULL,
    "decididoPor" TEXT,
    "decididoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorrecaoPonto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TipoEpi" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ca" TEXT,
    "validadeCA" TIMESTAMP(3),
    "trocaDias" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TipoEpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntregaEpi" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipoEpiId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL DEFAULT 1,
    "entregueEm" TIMESTAMP(3) NOT NULL,
    "trocarAte" TIMESTAMP(3),
    "assinaturaId" TEXT,
    "entreguePor" TEXT NOT NULL,
    "devolvidoEm" TIMESTAMP(3),
    "motivoTroca" TEXT,

    CONSTRAINT "EntregaEpi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Treinamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "descricao" TEXT,
    "realizadoEm" TIMESTAMP(3) NOT NULL,
    "validoAte" TIMESTAMP(3) NOT NULL,
    "entidade" TEXT,
    "certificadoId" TEXT,
    "registradoPor" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Treinamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarcacaoPonto_empresaId_usuarioId_em_idx" ON "MarcacaoPonto"("empresaId", "usuarioId", "em");

-- CreateIndex
CREATE INDEX "CorrecaoPonto_empresaId_status_idx" ON "CorrecaoPonto"("empresaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "TipoEpi_empresaId_nome_key" ON "TipoEpi"("empresaId", "nome");

-- CreateIndex
CREATE INDEX "EntregaEpi_empresaId_usuarioId_idx" ON "EntregaEpi"("empresaId", "usuarioId");

-- CreateIndex
CREATE INDEX "Treinamento_empresaId_usuarioId_tipo_idx" ON "Treinamento"("empresaId", "usuarioId", "tipo");

-- AddForeignKey
ALTER TABLE "EntregaEpi" ADD CONSTRAINT "EntregaEpi_tipoEpiId_fkey" FOREIGN KEY ("tipoEpiId") REFERENCES "TipoEpi"("id") ON DELETE CASCADE ON UPDATE CASCADE;
