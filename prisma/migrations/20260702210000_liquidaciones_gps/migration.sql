-- CreateEnum
CREATE TYPE "EstadoLiquidacion" AS ENUM ('BORRADOR', 'CERRADA', 'PAGADA');

-- AlterTable
ALTER TABLE "Chofer" ADD COLUMN "ultimaLat" DOUBLE PRECISION,
ADD COLUMN "ultimaLng" DOUBLE PRECISION,
ADD COLUMN "ultimaUbicAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TarifaChofer" (
    "id" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "montoPorEntrega" DECIMAL(10,2) NOT NULL,
    "montoPorRuta" DECIMAL(10,2),
    "vigenteDesde" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TarifaChofer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Liquidacion" (
    "id" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "periodoDesde" TIMESTAMP(3) NOT NULL,
    "periodoHasta" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoLiquidacion" NOT NULL DEFAULT 'BORRADOR',
    "total" DECIMAL(10,2) NOT NULL,
    "entregas" INTEGER NOT NULL,
    "fallidos" INTEGER NOT NULL,
    "rutas" INTEGER NOT NULL,
    "notas" TEXT,
    "cerradaAt" TIMESTAMP(3),
    "pagadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Liquidacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LiquidacionLinea" (
    "id" TEXT NOT NULL,
    "liquidacionId" TEXT NOT NULL,
    "rutaId" TEXT NOT NULL,
    "entregas" INTEGER NOT NULL,
    "fallidos" INTEGER NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "LiquidacionLinea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UbicacionChofer" (
    "id" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "rutaId" TEXT,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracy" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UbicacionChofer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TarifaChofer_choferId_key" ON "TarifaChofer"("choferId");

-- CreateIndex
CREATE INDEX "Liquidacion_choferId_periodoDesde_idx" ON "Liquidacion"("choferId", "periodoDesde");

-- CreateIndex
CREATE INDEX "Liquidacion_estado_idx" ON "Liquidacion"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "LiquidacionLinea_liquidacionId_rutaId_key" ON "LiquidacionLinea"("liquidacionId", "rutaId");

-- CreateIndex
CREATE INDEX "UbicacionChofer_choferId_createdAt_idx" ON "UbicacionChofer"("choferId", "createdAt");

-- CreateIndex
CREATE INDEX "UbicacionChofer_rutaId_createdAt_idx" ON "UbicacionChofer"("rutaId", "createdAt");

-- AddForeignKey
ALTER TABLE "TarifaChofer" ADD CONSTRAINT "TarifaChofer_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Liquidacion" ADD CONSTRAINT "Liquidacion_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiquidacionLinea" ADD CONSTRAINT "LiquidacionLinea_liquidacionId_fkey" FOREIGN KEY ("liquidacionId") REFERENCES "Liquidacion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiquidacionLinea" ADD CONSTRAINT "LiquidacionLinea_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionChofer" ADD CONSTRAINT "UbicacionChofer_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UbicacionChofer" ADD CONSTRAINT "UbicacionChofer_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
