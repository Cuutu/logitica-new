-- AlterTable
ALTER TABLE "Liquidacion" ADD COLUMN IF NOT EXISTS "gastosExtras" JSONB NOT NULL DEFAULT '[]';
