-- CreateTable
CREATE TABLE IF NOT EXISTS "Zona" (
    "id" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "matchKeys" TEXT NOT NULL DEFAULT '',
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Zona_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClienteZonaTarifa" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "zonaId" TEXT NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClienteZonaTarifa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiquidacionClienteLinea" (
    "id" TEXT NOT NULL,
    "liquidacionClienteId" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "zonaId" TEXT,
    "zonaNombre" TEXT NOT NULL,
    "destinatario" TEXT NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "LiquidacionClienteLinea_pkey" PRIMARY KEY ("id")
);

-- AlterTable Envio
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "zonaId" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "zonaManual" BOOLEAN NOT NULL DEFAULT false;

-- Indexes
CREATE INDEX IF NOT EXISTS "Zona_logisticaId_orden_idx" ON "Zona"("logisticaId", "orden");
CREATE UNIQUE INDEX IF NOT EXISTS "Zona_logisticaId_nombre_key" ON "Zona"("logisticaId", "nombre");
CREATE UNIQUE INDEX IF NOT EXISTS "ClienteZonaTarifa_clienteId_zonaId_key" ON "ClienteZonaTarifa"("clienteId", "zonaId");
CREATE INDEX IF NOT EXISTS "ClienteZonaTarifa_zonaId_idx" ON "ClienteZonaTarifa"("zonaId");
CREATE INDEX IF NOT EXISTS "LiquidacionClienteLinea_liquidacionClienteId_idx" ON "LiquidacionClienteLinea"("liquidacionClienteId");
CREATE INDEX IF NOT EXISTS "LiquidacionClienteLinea_envioId_idx" ON "LiquidacionClienteLinea"("envioId");
CREATE INDEX IF NOT EXISTS "Envio_zonaId_idx" ON "Envio"("zonaId");

-- FKs
DO $$ BEGIN
  ALTER TABLE "Zona" ADD CONSTRAINT "Zona_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ClienteZonaTarifa" ADD CONSTRAINT "ClienteZonaTarifa_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ClienteZonaTarifa" ADD CONSTRAINT "ClienteZonaTarifa_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "Envio" ADD CONSTRAINT "Envio_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "LiquidacionClienteLinea" ADD CONSTRAINT "LiquidacionClienteLinea_liquidacionClienteId_fkey" FOREIGN KEY ("liquidacionClienteId") REFERENCES "LiquidacionCliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "LiquidacionClienteLinea" ADD CONSTRAINT "LiquidacionClienteLinea_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
