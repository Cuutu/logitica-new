-- AlterTable
ALTER TABLE "Envio" ADD COLUMN "mlShipmentId" TEXT;
ALTER TABLE "Envio" ADD COLUMN "mlLastEventSortKey" TEXT;

-- AlterTable
ALTER TABLE "MercadolibreWebhookInbox" ADD COLUMN "notificationAttempts" INTEGER;
ALTER TABLE "MercadolibreWebhookInbox" ADD COLUMN "notificationReceived" TEXT;

-- CreateTable
CREATE TABLE "MercadolibreWebhookEffect" (
    "id" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "integracionId" TEXT NOT NULL,
    "effectKey" TEXT NOT NULL,
    "targetEstado" "EstadoEnvio" NOT NULL,
    "inboxEventId" TEXT,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MercadolibreWebhookEffect_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MercadolibreWebhookEffect_effectKey_key" ON "MercadolibreWebhookEffect"("effectKey");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookEffect_envioId_idx" ON "MercadolibreWebhookEffect"("envioId");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookEffect_integracionId_appliedAt_idx" ON "MercadolibreWebhookEffect"("integracionId", "appliedAt");

-- CreateIndex
CREATE INDEX "Envio_integracionId_mlShipmentId_idx" ON "Envio"("integracionId", "mlShipmentId");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_resource_notificationAttempts_idx" ON "MercadolibreWebhookInbox"("resource", "notificationAttempts");

-- AddForeignKey
ALTER TABLE "MercadolibreWebhookEffect" ADD CONSTRAINT "MercadolibreWebhookEffect_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
