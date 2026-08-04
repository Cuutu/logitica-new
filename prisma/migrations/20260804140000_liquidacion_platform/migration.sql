-- CreateEnum
CREATE TYPE "EstadoLiquidacionPlatform" AS ENUM ('BORRADOR', 'EMITIDA', 'PAGADA', 'ANULADA');

-- CreateTable
CREATE TABLE "LiquidacionPlatform" (
    "id" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "periodoDesde" TIMESTAMP(3) NOT NULL,
    "periodoHasta" TIMESTAMP(3) NOT NULL,
    "cantidadEnvios" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,
    "importeTotal" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoLiquidacionPlatform" NOT NULL DEFAULT 'BORRADOR',
    "emitidaAt" TIMESTAMP(3),
    "pagadaAt" TIMESTAMP(3),
    "anuladaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiquidacionPlatform_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiquidacionPlatformItem" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "entregadoAt" TIMESTAMP(3) NOT NULL,
    "precioUnitario" DECIMAL(10,2) NOT NULL,
    "importe" DECIMAL(10,2) NOT NULL,
    "billingKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiquidacionPlatformItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LiquidacionPlatform_logisticaId_createdAt_idx" ON "LiquidacionPlatform"("logisticaId", "createdAt");

-- CreateIndex
CREATE INDEX "LiquidacionPlatform_estado_idx" ON "LiquidacionPlatform"("estado");

-- CreateIndex
CREATE INDEX "LiquidacionPlatform_periodoDesde_periodoHasta_idx" ON "LiquidacionPlatform"("periodoDesde", "periodoHasta");

-- CreateIndex
CREATE INDEX "LiquidacionPlatform_pagadaAt_idx" ON "LiquidacionPlatform"("pagadaAt");

-- CreateIndex
CREATE UNIQUE INDEX "LiquidacionPlatformItem_billingKey_key" ON "LiquidacionPlatformItem"("billingKey");

-- CreateIndex
CREATE INDEX "LiquidacionPlatformItem_liquidacionId_idx" ON "LiquidacionPlatformItem"("liquidacionId");

-- CreateIndex
CREATE INDEX "LiquidacionPlatformItem_envioId_idx" ON "LiquidacionPlatformItem"("envioId");

-- CreateIndex
CREATE INDEX "EventoEnvio_estado_createdAt_idx" ON "EventoEnvio"("estado", "createdAt");

-- AddForeignKey
ALTER TABLE "LiquidacionPlatform" ADD CONSTRAINT "LiquidacionPlatform_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiquidacionPlatformItem" ADD CONSTRAINT "LiquidacionPlatformItem_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "LiquidacionPlatform"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiquidacionPlatformItem" ADD CONSTRAINT "LiquidacionPlatformItem_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
