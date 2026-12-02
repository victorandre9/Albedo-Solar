-- CreateEnum
CREATE TYPE "TipoPessoa" AS ENUM ('PF', 'PJ');

-- CreateEnum
CREATE TYPE "OrigemContato" AS ENUM ('WHATSAPP', 'TELEFONE', 'GOOGLE', 'PAGINA_BAIRRO', 'INDICACAO', 'INSTAGRAM', 'SITE', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoImovel" AS ENUM ('RESIDENCIA', 'COMERCIO', 'CONDOMINIO', 'INDUSTRIA', 'RURAL', 'OUTRO');

-- CreateEnum
CREATE TYPE "TipoLigacao" AS ENUM ('MONOFASICA', 'BIFASICA', 'TRIFASICA');

-- CreateEnum
CREATE TYPE "TipoItem" AS ENUM ('SERVICO', 'PRODUTO');

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "TipoPessoa" NOT NULL DEFAULT 'PF',
    "nome" TEXT NOT NULL,
    "documento" TEXT,
    "telefone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "origem" "OrigemContato",
    "observacoes" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Imovel" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "apelido" TEXT,
    "tipo" "TipoImovel" NOT NULL DEFAULT 'RESIDENCIA',
    "logradouro" TEXT NOT NULL,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "uf" CHAR(2) NOT NULL,
    "cep" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "tipoLigacao" "TipoLigacao",
    "padraoEntrada" TEXT,
    "cargaInstaladaKw" DOUBLE PRECISION,
    "quadro" TEXT,
    "temSpda" BOOLEAN NOT NULL DEFAULT false,
    "temSolar" BOOLEAN NOT NULL DEFAULT false,
    "potenciaSolarKwp" DOUBLE PRECISION,
    "temCarregador" BOOLEAN NOT NULL DEFAULT false,
    "observacoes" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Imovel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemCatalogo" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "TipoItem" NOT NULL,
    "codigo" TEXT,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "linhaId" TEXT,
    "unidade" TEXT NOT NULL DEFAULT 'un',
    "precoCentavos" INTEGER NOT NULL,
    "custoCentavos" INTEGER NOT NULL DEFAULT 0,
    "tempoPadraoMin" INTEGER,
    "garantiaDias" INTEGER,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemCatalogo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComposicaoItem" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ComposicaoItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cliente_empresaId_nome_idx" ON "Cliente"("empresaId", "nome");

-- CreateIndex
CREATE UNIQUE INDEX "Cliente_empresaId_documento_key" ON "Cliente"("empresaId", "documento");

-- CreateIndex
CREATE INDEX "Imovel_empresaId_bairro_idx" ON "Imovel"("empresaId", "bairro");

-- CreateIndex
CREATE INDEX "Imovel_clienteId_idx" ON "Imovel"("clienteId");

-- CreateIndex
CREATE INDEX "ItemCatalogo_empresaId_tipo_ativo_idx" ON "ItemCatalogo"("empresaId", "tipo", "ativo");

-- CreateIndex
CREATE UNIQUE INDEX "ItemCatalogo_empresaId_codigo_key" ON "ItemCatalogo"("empresaId", "codigo");

-- CreateIndex
CREATE INDEX "ComposicaoItem_empresaId_idx" ON "ComposicaoItem"("empresaId");

-- CreateIndex
CREATE UNIQUE INDEX "ComposicaoItem_servicoId_materialId_key" ON "ComposicaoItem"("servicoId", "materialId");

-- AddForeignKey
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Imovel" ADD CONSTRAINT "Imovel_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Imovel" ADD CONSTRAINT "Imovel_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemCatalogo" ADD CONSTRAINT "ItemCatalogo_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemCatalogo" ADD CONSTRAINT "ItemCatalogo_linhaId_fkey" FOREIGN KEY ("linhaId") REFERENCES "LinhaServico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComposicaoItem" ADD CONSTRAINT "ComposicaoItem_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "ItemCatalogo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComposicaoItem" ADD CONSTRAINT "ComposicaoItem_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "ItemCatalogo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
