-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('DONO', 'GESTOR_COMERCIAL', 'VENDEDOR_INTERNO', 'VENDEDOR_EXTERNO', 'ATENDENTE', 'TECNICO', 'ENGENHEIRO', 'FINANCEIRO');

-- CreateEnum
CREATE TYPE "ModoCarteira" AS ENUM ('SEPARADAS', 'EXTERNO_DONO_INTERNO_APOIA', 'COMPARTILHADA');

-- CreateEnum
CREATE TYPE "TipoLinha" AS ENUM ('PLANTAO_24H', 'RESIDENCIAL', 'COMERCIAL', 'ENERGIA_SOLAR', 'CARREGADOR_VEICULAR', 'PROJETO_ELETRICO', 'LAUDO_TECNICO', 'PADRAO_CEMIG');

-- CreateEnum
CREATE TYPE "Fluxo" AS ENUM ('CHAMADO', 'SERVICO_CURTO', 'PROJETO', 'CONTRATO_RECORRENTE', 'VENDA_PRODUTO', 'DOCUMENTO_TECNICO');

-- CreateEnum
CREATE TYPE "UnidadePrazo" AS ENUM ('MINUTOS', 'HORAS', 'DIAS', 'MESES', 'ANOS');

-- CreateTable
CREATE TABLE "Empresa" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "dominio" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "tema" JSONB,
    "modoCarteira" "ModoCarteira" NOT NULL DEFAULT 'EXTERNO_DONO_INTERNO_APOIA',
    "minutosRespostaLead" INTEGER NOT NULL DEFAULT 10,
    "minutosPromessaPlantao" INTEGER NOT NULL DEFAULT 30,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadaEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "perfis" "Perfil"[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "telefone" TEXT,
    "regiao" TEXT,
    "ultimoAcesso" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinhaServico" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "TipoLinha" NOT NULL,
    "nome" TEXT NOT NULL,
    "fluxos" "Fluxo"[],
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LinhaServico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtapaLinha" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "linhaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "EtapaLinha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prazo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "rotulo" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    "unidade" "UnidadePrazo" NOT NULL,
    "nota" TEXT,

    CONSTRAINT "Prazo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_slug_key" ON "Empresa"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Empresa_dominio_key" ON "Empresa"("dominio");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE INDEX "Usuario_empresaId_idx" ON "Usuario"("empresaId");

-- CreateIndex
CREATE INDEX "LinhaServico_empresaId_idx" ON "LinhaServico"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "LinhaServico_empresaId_tipo_key" ON "LinhaServico"("empresaId", "tipo");

-- CreateIndex
CREATE INDEX "EtapaLinha_empresaId_idx" ON "EtapaLinha"("empresaId");

-- CreateIndex
CREATE INDEX "EtapaLinha_linhaId_ordem_idx" ON "EtapaLinha"("linhaId", "ordem");

-- CreateIndex
CREATE INDEX "Prazo_empresaId_idx" ON "Prazo"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "Prazo_empresaId_chave_key" ON "Prazo"("empresaId", "chave");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinhaServico" ADD CONSTRAINT "LinhaServico_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapaLinha" ADD CONSTRAINT "EtapaLinha_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtapaLinha" ADD CONSTRAINT "EtapaLinha_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "LinhaServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prazo" ADD CONSTRAINT "Prazo_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
