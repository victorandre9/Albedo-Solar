-- CreateEnum
CREATE TYPE "ModoDistribuicao" AS ENUM ('RODIZIO', 'REGIAO', 'LINHA');

-- CreateEnum
CREATE TYPE "StatusLead" AS ENUM ('NOVO', 'EM_ATENDIMENTO', 'CONVERTIDO', 'PERDIDO');

-- CreateEnum
CREATE TYPE "EventoLeadTipo" AS ENUM ('CRIADO', 'ATRIBUIDO', 'REPASSADO', 'RESPONDIDO', 'CONVERTIDO', 'PERDIDO');

-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN     "donoId" TEXT;

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "cursorRodizio" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "modoDistribuicao" "ModoDistribuicao" NOT NULL DEFAULT 'RODIZIO';

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "linhasVenda" "TipoLinha"[];

-- CreateTable
CREATE TABLE "ApoioVendedor" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "internoId" TEXT NOT NULL,
    "externoId" TEXT NOT NULL,

    CONSTRAINT "ApoioVendedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClienteApoio" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "percentual" INTEGER,

    CONSTRAINT "ClienteApoio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT,
    "whatsapp" TEXT,
    "origem" "OrigemContato" NOT NULL,
    "linhaId" TEXT,
    "bairro" TEXT,
    "mensagem" TEXT,
    "status" "StatusLead" NOT NULL DEFAULT 'NOVO',
    "responsavelId" TEXT,
    "atribuidoEm" TIMESTAMP(3),
    "prazoResposta" TIMESTAMP(3),
    "respondidoEm" TIMESTAMP(3),
    "clienteId" TEXT,
    "motivoPerda" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadEvento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "tipo" "EventoLeadTipo" NOT NULL,
    "usuarioId" TEXT,
    "detalhe" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadEvento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApoioVendedor_empresaId_idx" ON "ApoioVendedor"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "ApoioVendedor_internoId_externoId_key" ON "ApoioVendedor"("internoId", "externoId");

-- CreateIndex
CREATE INDEX "ClienteApoio_empresaId_idx" ON "ClienteApoio"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "ClienteApoio_clienteId_usuarioId_key" ON "ClienteApoio"("clienteId", "usuarioId");

-- CreateIndex
CREATE INDEX "Lead_empresaId_status_idx" ON "Lead"("empresaId", "status");

-- CreateIndex
CREATE INDEX "Lead_empresaId_responsavelId_status_idx" ON "Lead"("empresaId", "responsavelId", "status");

-- CreateIndex
CREATE INDEX "LeadEvento_leadId_criadoEm_idx" ON "LeadEvento"("leadId", "criadoEm");

-- CreateIndex
CREATE INDEX "Cliente_empresaId_donoId_idx" ON "Cliente"("empresaId", "donoId");

-- AddForeignKey
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_donoId_fkey" FOREIGN KEY ("donoId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApoioVendedor" ADD CONSTRAINT "ApoioVendedor_internoId_fkey" FOREIGN KEY ("internoId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApoioVendedor" ADD CONSTRAINT "ApoioVendedor_externoId_fkey" FOREIGN KEY ("externoId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClienteApoio" ADD CONSTRAINT "ClienteApoio_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClienteApoio" ADD CONSTRAINT "ClienteApoio_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadEvento" ADD CONSTRAINT "LeadEvento_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;
