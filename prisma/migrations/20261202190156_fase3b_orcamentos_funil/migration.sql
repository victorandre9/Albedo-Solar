-- CreateEnum
CREATE TYPE "StatusOrcamento" AS ENUM ('RASCUNHO', 'ENVIADO', 'APROVADO', 'RECUSADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "NivelOpcao" AS ENUM ('BASICA', 'RECOMENDADA', 'COMPLETA');

-- CreateEnum
CREATE TYPE "StatusNegocio" AS ENUM ('ABERTO', 'GANHO', 'PERDIDO');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroOrcamento" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "Orcamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "linhaId" TEXT,
    "vendedorId" TEXT NOT NULL,
    "negocioId" TEXT,
    "titulo" TEXT NOT NULL,
    "observacoes" TEXT,
    "status" "StatusOrcamento" NOT NULL DEFAULT 'RASCUNHO',
    "validadeDias" INTEGER NOT NULL DEFAULT 15,
    "tokenPublico" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3),
    "proximoContatoEm" TIMESTAMP(3),
    "aprovadoEm" TIMESTAMP(3),
    "opcaoAprovadaId" TEXT,
    "aprovadoPorNome" TEXT,
    "aprovadoVia" TEXT,
    "recusadoEm" TIMESTAMP(3),
    "canceladoEm" TIMESTAMP(3),
    "motivo" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Orcamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OpcaoOrcamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "orcamentoId" TEXT NOT NULL,
    "nivel" "NivelOpcao" NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,

    CONSTRAINT "OpcaoOrcamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemOrcamento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "opcaoId" TEXT NOT NULL,
    "itemCatalogoId" TEXT,
    "descricao" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "precoUnitCentavos" INTEGER NOT NULL,
    "custoUnitCentavos" INTEGER NOT NULL DEFAULT 0,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ItemOrcamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Negocio" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "linhaId" TEXT NOT NULL,
    "etapaId" TEXT,
    "vendedorId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL DEFAULT 0,
    "status" "StatusNegocio" NOT NULL DEFAULT 'ABERTO',
    "motivoPerda" TEXT,
    "previsaoFechamento" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Negocio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Orcamento_tokenPublico_key" ON "Orcamento"("tokenPublico");

-- CreateIndex
CREATE INDEX "Orcamento_empresaId_status_enviadoEm_idx" ON "Orcamento"("empresaId", "status", "enviadoEm");

-- CreateIndex
CREATE INDEX "Orcamento_empresaId_vendedorId_idx" ON "Orcamento"("empresaId", "vendedorId");

-- CreateIndex
CREATE UNIQUE INDEX "Orcamento_empresaId_numero_key" ON "Orcamento"("empresaId", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "OpcaoOrcamento_orcamentoId_nivel_key" ON "OpcaoOrcamento"("orcamentoId", "nivel");

-- CreateIndex
CREATE INDEX "ItemOrcamento_opcaoId_idx" ON "ItemOrcamento"("opcaoId");

-- CreateIndex
CREATE INDEX "Negocio_empresaId_linhaId_status_idx" ON "Negocio"("empresaId", "linhaId", "status");

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_imovelId_fkey" FOREIGN KEY ("imovelId") REFERENCES "Imovel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "LinhaServico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Orcamento" ADD CONSTRAINT "Orcamento_negocioId_fkey" FOREIGN KEY ("negocioId") REFERENCES "Negocio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OpcaoOrcamento" ADD CONSTRAINT "OpcaoOrcamento_orcamentoId_fkey" FOREIGN KEY ("orcamentoId") REFERENCES "Orcamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemOrcamento" ADD CONSTRAINT "ItemOrcamento_opcaoId_fkey" FOREIGN KEY ("opcaoId") REFERENCES "OpcaoOrcamento"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemOrcamento" ADD CONSTRAINT "ItemOrcamento_itemCatalogoId_fkey" FOREIGN KEY ("itemCatalogoId") REFERENCES "ItemCatalogo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "LinhaServico"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "EtapaLinha"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Negocio" ADD CONSTRAINT "Negocio_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
