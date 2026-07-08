-- CreateEnum
CREATE TYPE "IntegracionPlataforma" AS ENUM ('TIENDANUBE');

-- CreateEnum
CREATE TYPE "EnvioOrigen" AS ENUM ('MANUAL', 'CSV', 'CAPTURA', 'TIENDANUBE');

-- CreateEnum
CREATE TYPE "IntegracionLogNivel" AS ENUM ('INFO', 'ERROR');

-- AlterTable
ALTER TABLE "Envio" ADD COLUMN     "origen" "EnvioOrigen" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "integracionId" TEXT;

-- CreateTable
CREATE TABLE "Integracion" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "plataforma" "IntegracionPlataforma" NOT NULL,
    "storeId" TEXT NOT NULL,
    "storeName" TEXT,
    "accessToken" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "ultimoSync" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Integracion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegracionLog" (
    "id" TEXT NOT NULL,
    "integracionId" TEXT NOT NULL,
    "nivel" "IntegracionLogNivel" NOT NULL DEFAULT 'INFO',
    "mensaje" TEXT NOT NULL,
    "detalle" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegracionLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Envio_origen_idx" ON "Envio"("origen");

-- CreateIndex
CREATE UNIQUE INDEX "Envio_integracionId_externalId_key" ON "Envio"("integracionId", "externalId");

-- CreateIndex
CREATE INDEX "Integracion_clienteId_idx" ON "Integracion"("clienteId");

-- CreateIndex
CREATE UNIQUE INDEX "Integracion_plataforma_storeId_key" ON "Integracion"("plataforma", "storeId");

-- CreateIndex
CREATE INDEX "IntegracionLog_integracionId_createdAt_idx" ON "IntegracionLog"("integracionId", "createdAt");

-- AddForeignKey
ALTER TABLE "Envio" ADD CONSTRAINT "Envio_integracionId_fkey" FOREIGN KEY ("integracionId") REFERENCES "Integracion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Integracion" ADD CONSTRAINT "Integracion_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntegracionLog" ADD CONSTRAINT "IntegracionLog_integracionId_fkey" FOREIGN KEY ("integracionId") REFERENCES "Integracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
