-- AlterTable
ALTER TABLE "Liquidacion" ADD COLUMN IF NOT EXISTS "colectas" INTEGER NOT NULL DEFAULT 0;

-- Backfill: antes 1 colecta por ruta
UPDATE "Liquidacion" SET "colectas" = "rutas" WHERE "colectas" = 0 AND "rutas" > 0;
