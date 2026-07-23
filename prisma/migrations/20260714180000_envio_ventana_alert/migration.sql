-- AlterTable
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "ventanaAlertSentAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Envio_ventanaHasta_ventanaAlertSentAt_idx" ON "Envio"("ventanaHasta", "ventanaAlertSentAt");
