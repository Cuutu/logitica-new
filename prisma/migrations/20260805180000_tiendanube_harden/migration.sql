-- Tiendanube harden: CANCELADO, FO key, webhook inbox, outbound state

-- EstadoEnvio: CANCELADO
ALTER TYPE "EstadoEnvio" ADD VALUE IF NOT EXISTS 'CANCELADO';

-- Enums inbox / resultado
DO $$ BEGIN
  CREATE TYPE "IntegracionWebhookEstado" AS ENUM (
    'PENDING', 'PROCESSING', 'PROCESSED', 'IGNORED', 'RETRYING', 'FAILED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "IntegracionProcesoResultado" AS ENUM (
    'IMPORTED',
    'UPDATED',
    'IGNORED_PICKUP',
    'IGNORED_EXTERNAL_CARRIER',
    'IGNORED_NOT_PAID',
    'REQUIRES_ADDRESS_CORRECTION',
    'CANCELLED',
    'CANCEL_ALERT',
    'CANCEL_INCONSISTENCY',
    'RETRYABLE_ERROR',
    'PERMANENT_ERROR',
    'DUPLICATE_NOOP',
    'IGNORED_OTHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Envio: fulfillment + alertas + outbound
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "externalFulfillmentId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "externalOrderNumber" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "alertaOperativa" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "alertaOperativaAt" TIMESTAMP(3);
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "canceladoMotivo" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "canceladoOrigen" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "canceladoAt" TIMESTAMP(3);
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundEstado" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundAt" TIMESTAMP(3);
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundAttempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundLastError" TEXT;
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundNextRetryAt" TIMESTAMP(3);
ALTER TABLE "Envio" ADD COLUMN IF NOT EXISTS "tnOutboundLastResult" TEXT;

-- Replace unique (integracionId, externalId) → include fulfillment
DROP INDEX IF EXISTS "Envio_integracionId_externalId_key";
CREATE UNIQUE INDEX IF NOT EXISTS "Envio_integracionId_externalId_externalFulfillmentId_key"
  ON "Envio"("integracionId", "externalId", "externalFulfillmentId");

CREATE INDEX IF NOT EXISTS "Envio_alertaOperativaAt_idx" ON "Envio"("alertaOperativaAt");
CREATE INDEX IF NOT EXISTS "Envio_tnOutboundNextRetryAt_idx" ON "Envio"("tnOutboundNextRetryAt");

-- Integracion metadata
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "lastWebhookAt" TIMESTAMP(3);
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "lastOutboundAt" TIMESTAMP(3);
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "suspendedAt" TIMESTAMP(3);
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "uninstalledAt" TIMESTAMP(3);
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "reconcileLockedAt" TIMESTAMP(3);
ALTER TABLE "Integracion" ADD COLUMN IF NOT EXISTS "reconcileLockId" TEXT;

-- Webhook inbox
CREATE TABLE IF NOT EXISTS "IntegracionWebhookEvent" (
  "id" TEXT NOT NULL,
  "integracionId" TEXT NOT NULL,
  "logisticaId" TEXT NOT NULL,
  "plataforma" "IntegracionPlataforma" NOT NULL,
  "event" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "externalOrderId" TEXT,
  "fulfillmentId" TEXT,
  "payload" JSONB NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "estado" "IntegracionWebhookEstado" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastError" TEXT,
  "nextAttemptAt" TIMESTAMP(3),
  "processedAt" TIMESTAMP(3),
  "resultado" "IntegracionProcesoResultado",
  "resultadoDetalle" TEXT,
  "dedupeKey" TEXT,
  "processingLockedAt" TIMESTAMP(3),
  "processingLockId" TEXT,
  CONSTRAINT "IntegracionWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "IntegracionWebhookEvent_estado_nextAttemptAt_idx"
  ON "IntegracionWebhookEvent"("estado", "nextAttemptAt");
CREATE INDEX IF NOT EXISTS "IntegracionWebhookEvent_integracionId_receivedAt_idx"
  ON "IntegracionWebhookEvent"("integracionId", "receivedAt");
CREATE INDEX IF NOT EXISTS "IntegracionWebhookEvent_logisticaId_receivedAt_idx"
  ON "IntegracionWebhookEvent"("logisticaId", "receivedAt");
CREATE INDEX IF NOT EXISTS "IntegracionWebhookEvent_dedupeKey_idx"
  ON "IntegracionWebhookEvent"("dedupeKey");
CREATE INDEX IF NOT EXISTS "IntegracionWebhookEvent_externalOrderId_idx"
  ON "IntegracionWebhookEvent"("externalOrderId");

DO $$ BEGIN
  ALTER TABLE "IntegracionWebhookEvent"
    ADD CONSTRAINT "IntegracionWebhookEvent_integracionId_fkey"
    FOREIGN KEY ("integracionId") REFERENCES "Integracion"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
