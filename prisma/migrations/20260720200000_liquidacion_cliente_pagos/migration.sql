ALTER TABLE "LiquidacionCliente" ADD COLUMN IF NOT EXISTS "saldoAnterior" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "LiquidacionCliente" ADD COLUMN IF NOT EXISTS "montoPagado" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "LiquidacionCliente" ADD COLUMN IF NOT EXISTS "consolidadaEnId" TEXT;

CREATE INDEX IF NOT EXISTS "LiquidacionCliente_consolidadaEnId_idx" ON "LiquidacionCliente"("consolidadaEnId");

DO $$ BEGIN
  ALTER TABLE "LiquidacionCliente" ADD CONSTRAINT "LiquidacionCliente_consolidadaEnId_fkey" FOREIGN KEY ("consolidadaEnId") REFERENCES "LiquidacionCliente"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
