-- CreateEnum
CREATE TYPE "StatusProjeto" AS ENUM ('ATIVO', 'PAUSADO', 'CONCLUIDO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "Orgao" AS ENUM ('CEMIG', 'PREFEITURA', 'BOMBEIROS', 'CREA', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusProcesso" AS ENUM ('ABERTO', 'EM_ANALISE', 'EXIGENCIA', 'APROVADO', 'REPROVADO', 'CANCELADO');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "proximoNumeroProjeto" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "OrdemServico" ADD COLUMN     "projetoId" TEXT;

-- CreateTable
CREATE TABLE "Projeto" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "clienteId" TEXT NOT NULL,
    "imovelId" TEXT,
    "linhaId" TEXT NOT NULL,
    "orcamentoId" TEXT,
    "titulo" TEXT NOT NULL,
    "valorCentavos" INTEGER NOT NULL DEFAULT 0,
    "responsavelId" TEXT,
    "status" "StatusProjeto" NOT NULL DEFAULT 'ATIVO',
    "previsaoEntrega" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluidoEm" TIMESTAMP(3),

    CONSTRAINT "Projeto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtapaProjeto" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "projetoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "iniciadaEm" TIMESTAMP(3),
    "concluidaEm" TIMESTAMP(3),
    "observacao" TEXT,

    CONSTRAINT "EtapaProjeto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessoOrgao" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "projetoId" TEXT,
    "clienteId" TEXT NOT NULL,
    "orgao" "Orgao" NOT NULL,
    "tipo" TEXT NOT NULL,
    "protocolo" TEXT,
    "status" "StatusProcesso" NOT NULL DEFAULT 'ABERTO',
    "abertoEm" TIMESTAMP(3) NOT NULL,
    "prazoResposta" TIMESTAMP(3),
    "parecerValidoAte" TIMESTAMP(3),
    "encerradoEm" TIMESTAMP(3),
    "criadoPor" TEXT NOT NULL,

    CONSTRAINT "ProcessoOrgao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoProcesso" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "processoId" TEXT NOT NULL,
    "status" "StatusProcesso" NOT NULL,
    "detalhe" TEXT NOT NULL,
    "em" TIMESTAMP(3) NOT NULL,
    "usuarioId" TEXT NOT NULL,

    CONSTRAINT "EventoProcesso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Projeto_orcamentoId_key" ON "Projeto"("orcamentoId");

-- CreateIndex
CREATE INDEX "Projeto_empresaId_status_idx" ON "Projeto"("empresaId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Projeto_empresaId_numero_key" ON "Projeto"("empresaId", "numero");

-- CreateIndex
CREATE INDEX "EtapaProjeto_projetoId_ordem_idx" ON "EtapaProjeto"("projetoId", "ordem");

-- CreateIndex
CREATE INDEX "ProcessoOrgao_empresaId_status_idx" ON "ProcessoOrgao"("empresaId", "status");

-- CreateIndex
CREATE INDEX "ProcessoOrgao_empresaId_projetoId_idx" ON "ProcessoOrgao"("empresaId", "projetoId");

-- CreateIndex
CREATE INDEX "EventoProcesso_processoId_em_idx" ON "EventoProcesso"("processoId", "em");

-- AddForeignKey
ALTER TABLE "EtapaProjeto" ADD CONSTRAINT "EtapaProjeto_projetoId_fkey" FOREIGN KEY ("projetoId") REFERENCES "Projeto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoProcesso" ADD CONSTRAINT "EventoProcesso_processoId_fkey" FOREIGN KEY ("processoId") REFERENCES "ProcessoOrgao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
