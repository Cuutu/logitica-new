-- AlterTable: territorio por polígono
ALTER TABLE "AsignacionRegla" ALTER COLUMN "zonaId" DROP NOT NULL;

ALTER TABLE "AsignacionRegla" ADD COLUMN "nombre" TEXT NOT NULL DEFAULT '';
ALTER TABLE "AsignacionRegla" ADD COLUMN "polygon" JSONB;
ALTER TABLE "AsignacionRegla" ADD COLUMN "color" TEXT;

DROP INDEX IF EXISTS "AsignacionRegla_logisticaId_zonaId_choferId_key";

ALTER TABLE "AsignacionRegla" DROP CONSTRAINT IF EXISTS "AsignacionRegla_zonaId_fkey";
ALTER TABLE "AsignacionRegla" ADD CONSTRAINT "AsignacionRegla_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE SET NULL ON UPDATE CASCADE;
