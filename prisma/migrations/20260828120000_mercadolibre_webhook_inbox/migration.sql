-- CreateTable
CREATE TABLE "MercadolibreWebhookInbox" (
    "id" TEXT NOT NULL,
    "integracionId" TEXT,
    "logisticaId" TEXT,
    "rawBody" TEXT NOT NULL,
    "headers" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applicationId" TEXT,
    "userId" TEXT,
    "topic" TEXT,
    "resource" TEXT,
    "notificationSent" TEXT,
    "validationError" TEXT,
    "dedupeKey" TEXT,
    "receptionDuplicate" BOOLEAN NOT NULL DEFAULT false,
    "duplicateOfId" TEXT,
    "estado" "IntegracionWebhookEstado" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "nextAttemptAt" TIMESTAMP(3),
    "processedAt" TIMESTAMP(3),
    "resultado" "IntegracionProcesoResultado",
    "resultadoDetalle" TEXT,
    "processingLockedAt" TIMESTAMP(3),
    "processingLockId" TEXT,

    CONSTRAINT "MercadolibreWebhookInbox_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_estado_nextAttemptAt_idx" ON "MercadolibreWebhookInbox"("estado", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_integracionId_receivedAt_idx" ON "MercadolibreWebhookInbox"("integracionId", "receivedAt");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_logisticaId_receivedAt_idx" ON "MercadolibreWebhookInbox"("logisticaId", "receivedAt");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_dedupeKey_receivedAt_idx" ON "MercadolibreWebhookInbox"("dedupeKey", "receivedAt");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_userId_receivedAt_idx" ON "MercadolibreWebhookInbox"("userId", "receivedAt");

-- CreateIndex
CREATE INDEX "MercadolibreWebhookInbox_receivedAt_idx" ON "MercadolibreWebhookInbox"("receivedAt");

-- AddForeignKey
ALTER TABLE "MercadolibreWebhookInbox" ADD CONSTRAINT "MercadolibreWebhookInbox_integracionId_fkey" FOREIGN KEY ("integracionId") REFERENCES "Integracion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
