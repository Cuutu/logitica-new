-- Tenedor de fondos del cobro particular
CREATE TYPE "TenedorFondosCobro" AS ENUM ('LOGISTICA', 'CHOFER');

ALTER TABLE "EnvioCobro" ADD COLUMN "tenedorFondos" "TenedorFondosCobro";
ALTER TABLE "EnvioCobro" ADD COLUMN "liquidacionId" TEXT;

-- Backfill: requiereRendicion=true ⇒ tenedor CHOFER
UPDATE "EnvioCobro"
SET "tenedorFondos" = 'CHOFER'
WHERE "requiereRendicion" = true AND "tenedorFondos" IS NULL;

UPDATE "EnvioCobro"
SET "tenedorFondos" = 'LOGISTICA'
WHERE "accion" = 'COBRAR'
  AND "estadoNuevo" = 'COBRADO'
  AND "requiereRendicion" = false
  AND "tenedorFondos" IS NULL
  AND "choferId" IS NOT NULL;

CREATE INDEX "EnvioCobro_choferId_tenedorFondos_liquidacionId_idx"
  ON "EnvioCobro"("choferId", "tenedorFondos", "liquidacionId");
CREATE INDEX "EnvioCobro_liquidacionId_idx" ON "EnvioCobro"("liquidacionId");

ALTER TABLE "EnvioCobro"
  ADD CONSTRAINT "EnvioCobro_liquidacionId_fkey"
  FOREIGN KEY ("liquidacionId") REFERENCES "Liquidacion"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Snapshots de saldo en liquidación chofer
ALTER TABLE "Liquidacion" ADD COLUMN "totalEntregas" DECIMAL(10,2);
ALTER TABLE "Liquidacion" ADD COLUMN "totalCobrosRetenidos" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Liquidacion" ADD COLUMN "saldoFinal" DECIMAL(10,2);

-- Histórico: saldo = total previo; sin cobros retenidos
UPDATE "Liquidacion"
SET "totalEntregas" = "total",
    "saldoFinal" = "total",
    "totalCobrosRetenidos" = 0
WHERE "saldoFinal" IS NULL;
