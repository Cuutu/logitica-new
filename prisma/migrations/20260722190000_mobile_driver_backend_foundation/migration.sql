-- Additive mobile driver backend foundation.
-- Legacy Ruta/Envio columns and defaults intentionally remain unchanged.

ALTER TYPE "EstadoRuta" ADD VALUE IF NOT EXISTS 'PLANIFICADA' BEFORE 'EN_CURSO';

CREATE TYPE "EstadoRutaParada" AS ENUM ('ASIGNADA', 'EN_CAMINO', 'ENTREGADA', 'FALLIDA', 'CANCELADA');
CREATE TYPE "MobileCommandType" AS ENUM ('START_ROUTE', 'FINISH_ROUTE', 'COMPLETE_STOP', 'FAIL_STOP');
CREATE TYPE "MobileCommandStatus" AS ENUM ('PENDING', 'APPLIED', 'CONFLICT', 'REJECTED');
CREATE TYPE "OperationalConflictStatus" AS ENUM ('OPEN', 'ACCEPTED_DRIVER_EVENT', 'KEPT_SERVER_STATE');
CREATE TYPE "DriverDevicePlatform" AS ENUM ('IOS', 'ANDROID', 'UNKNOWN');
CREATE TYPE "SensitiveDataAction" AS ENUM ('REVEAL_DNI', 'DOWNLOAD_EVIDENCE', 'EDIT_EVIDENCE', 'DELETE_EVIDENCE', 'RETENTION_PURGE');

ALTER TABLE "Ruta"
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "finishedAt" TIMESTAMP(3),
  ADD COLUMN "startedByUserId" TEXT,
  ADD COLUMN "finishedByUserId" TEXT,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "RutaParada" (
  "id" TEXT NOT NULL,
  "rutaId" TEXT NOT NULL,
  "envioId" TEXT NOT NULL,
  "orden" INTEGER,
  "estado" "EstadoRutaParada" NOT NULL DEFAULT 'ASIGNADA',
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "resolvedAt" TIMESTAMP(3),
  "removedAt" TIMESTAMP(3),
  "version" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RutaParada_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DriverDevice" (
  "id" TEXT NOT NULL,
  "choferId" TEXT NOT NULL,
  "installationId" TEXT NOT NULL,
  "platform" "DriverDevicePlatform" NOT NULL DEFAULT 'UNKNOWN',
  "expoPushToken" TEXT,
  "appVersion" TEXT,
  "environment" TEXT NOT NULL DEFAULT 'unknown',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "lastSeenAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriverDevice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MobileSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "deviceId" TEXT,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "lastUsedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MobileSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MobileCommand" (
  "id" TEXT NOT NULL,
  "clientMutationId" TEXT NOT NULL,
  "choferId" TEXT NOT NULL,
  "deviceId" TEXT,
  "rutaId" TEXT,
  "routeStopId" TEXT,
  "type" "MobileCommandType" NOT NULL,
  "status" "MobileCommandStatus" NOT NULL DEFAULT 'PENDING',
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "payload" JSONB,
  "result" JSONB,
  "errorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MobileCommand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OperationalConflict" (
  "id" TEXT NOT NULL,
  "mobileCommandId" TEXT NOT NULL,
  "rutaId" TEXT,
  "routeStopId" TEXT,
  "status" "OperationalConflictStatus" NOT NULL DEFAULT 'OPEN',
  "serverSnapshot" JSONB NOT NULL,
  "driverSnapshot" JSONB NOT NULL,
  "reasonCode" TEXT NOT NULL,
  "resolvedByUserId" TEXT,
  "resolutionReason" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OperationalConflict_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeliveryEvidence" (
  "id" TEXT NOT NULL,
  "logisticaId" TEXT NOT NULL,
  "routeStopId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "recipientFullName" TEXT,
  "dniCiphertext" BYTEA,
  "dniIv" BYTEA,
  "dniAuthTag" BYTEA,
  "dniLast4" TEXT,
  "encryptionKeyVersion" TEXT,
  "comment" TEXT,
  "photoStorageKey" TEXT,
  "photoMimeType" TEXT,
  "photoSizeBytes" INTEGER,
  "photoSha256" TEXT,
  "capturedAt" TIMESTAMP(3) NOT NULL,
  "capturedLat" DOUBLE PRECISION,
  "capturedLng" DOUBLE PRECISION,
  "capturedAccuracy" DOUBLE PRECISION,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "deletedAt" TIMESTAMP(3),
  "deletionReason" TEXT,
  "createdByUserId" TEXT NOT NULL,
  "createdByDeviceId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryEvidence_active_payload_check" CHECK (
    "deletedAt" IS NOT NULL OR (
      "recipientFullName" IS NOT NULL AND length(trim("recipientFullName")) > 0 AND
      "dniCiphertext" IS NOT NULL AND "dniIv" IS NOT NULL AND
      "dniAuthTag" IS NOT NULL AND "dniLast4" ~ '^[0-9]{4}$' AND
      "encryptionKeyVersion" IS NOT NULL AND
      "capturedLat" IS NOT NULL AND "capturedLng" IS NOT NULL
    )
  ),
  CONSTRAINT "DeliveryEvidence_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SensitiveDataAccessLog" (
  "id" TEXT NOT NULL,
  "logisticaId" TEXT NOT NULL,
  "evidenceId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "action" "SensitiveDataAction" NOT NULL,
  "reason" TEXT,
  "requestId" TEXT,
  "ipHash" TEXT,
  "deviceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SensitiveDataAccessLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RutaParada_rutaId_envioId_key" ON "RutaParada"("rutaId", "envioId");
CREATE INDEX "RutaParada_envioId_idx" ON "RutaParada"("envioId");
CREATE INDEX "RutaParada_rutaId_estado_idx" ON "RutaParada"("rutaId", "estado");
CREATE UNIQUE INDEX "DriverDevice_installationId_key" ON "DriverDevice"("installationId");
CREATE UNIQUE INDEX "DriverDevice_expoPushToken_key" ON "DriverDevice"("expoPushToken");
CREATE INDEX "DriverDevice_choferId_enabled_idx" ON "DriverDevice"("choferId", "enabled");
CREATE UNIQUE INDEX "MobileSession_tokenHash_key" ON "MobileSession"("tokenHash");
CREATE INDEX "MobileSession_userId_expiresAt_idx" ON "MobileSession"("userId", "expiresAt");
CREATE INDEX "MobileSession_deviceId_idx" ON "MobileSession"("deviceId");
CREATE UNIQUE INDEX "MobileCommand_choferId_clientMutationId_key" ON "MobileCommand"("choferId", "clientMutationId");
CREATE INDEX "MobileCommand_rutaId_createdAt_idx" ON "MobileCommand"("rutaId", "createdAt");
CREATE INDEX "MobileCommand_status_createdAt_idx" ON "MobileCommand"("status", "createdAt");
CREATE UNIQUE INDEX "OperationalConflict_mobileCommandId_key" ON "OperationalConflict"("mobileCommandId");
CREATE INDEX "OperationalConflict_status_createdAt_idx" ON "OperationalConflict"("status", "createdAt");
CREATE INDEX "OperationalConflict_rutaId_idx" ON "OperationalConflict"("rutaId");
CREATE INDEX "OperationalConflict_routeStopId_idx" ON "OperationalConflict"("routeStopId");
CREATE INDEX "OperationalConflict_resolvedByUserId_idx" ON "OperationalConflict"("resolvedByUserId");
CREATE UNIQUE INDEX "DeliveryEvidence_routeStopId_key" ON "DeliveryEvidence"("routeStopId");
CREATE UNIQUE INDEX "DeliveryEvidence_eventId_key" ON "DeliveryEvidence"("eventId");
CREATE INDEX "DeliveryEvidence_logisticaId_expiresAt_idx" ON "DeliveryEvidence"("logisticaId", "expiresAt");
CREATE INDEX "DeliveryEvidence_dniLast4_idx" ON "DeliveryEvidence"("dniLast4");
CREATE INDEX "DeliveryEvidence_createdByUserId_capturedAt_idx" ON "DeliveryEvidence"("createdByUserId", "capturedAt");
CREATE INDEX "DeliveryEvidence_createdByDeviceId_idx" ON "DeliveryEvidence"("createdByDeviceId");
CREATE INDEX "SensitiveDataAccessLog_evidenceId_createdAt_idx" ON "SensitiveDataAccessLog"("evidenceId", "createdAt");
CREATE INDEX "SensitiveDataAccessLog_actorUserId_createdAt_idx" ON "SensitiveDataAccessLog"("actorUserId", "createdAt");
CREATE INDEX "SensitiveDataAccessLog_logisticaId_createdAt_idx" ON "SensitiveDataAccessLog"("logisticaId", "createdAt");
CREATE INDEX "SensitiveDataAccessLog_deviceId_idx" ON "SensitiveDataAccessLog"("deviceId");
CREATE INDEX "Ruta_startedByUserId_idx" ON "Ruta"("startedByUserId");
CREATE INDEX "Ruta_finishedByUserId_idx" ON "Ruta"("finishedByUserId");

-- Legacy EN_CURSO rows have startedAt NULL and are intentionally excluded.
CREATE UNIQUE INDEX "Ruta_one_mobile_active_per_chofer_key"
  ON "Ruta"("choferId")
  WHERE "estado" = 'EN_CURSO' AND "startedAt" IS NOT NULL AND "finishedAt" IS NULL;

ALTER TABLE "Ruta" ADD CONSTRAINT "Ruta_startedByUserId_fkey" FOREIGN KEY ("startedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Ruta" ADD CONSTRAINT "Ruta_finishedByUserId_fkey" FOREIGN KEY ("finishedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RutaParada" ADD CONSTRAINT "RutaParada_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RutaParada" ADD CONSTRAINT "RutaParada_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DriverDevice" ADD CONSTRAINT "DriverDevice_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MobileSession" ADD CONSTRAINT "MobileSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MobileSession" ADD CONSTRAINT "MobileSession_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DriverDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MobileCommand" ADD CONSTRAINT "MobileCommand_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MobileCommand" ADD CONSTRAINT "MobileCommand_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DriverDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MobileCommand" ADD CONSTRAINT "MobileCommand_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MobileCommand" ADD CONSTRAINT "MobileCommand_routeStopId_fkey" FOREIGN KEY ("routeStopId") REFERENCES "RutaParada"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OperationalConflict" ADD CONSTRAINT "OperationalConflict_mobileCommandId_fkey" FOREIGN KEY ("mobileCommandId") REFERENCES "MobileCommand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OperationalConflict" ADD CONSTRAINT "OperationalConflict_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OperationalConflict" ADD CONSTRAINT "OperationalConflict_routeStopId_fkey" FOREIGN KEY ("routeStopId") REFERENCES "RutaParada"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OperationalConflict" ADD CONSTRAINT "OperationalConflict_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvidence" ADD CONSTRAINT "DeliveryEvidence_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvidence" ADD CONSTRAINT "DeliveryEvidence_routeStopId_fkey" FOREIGN KEY ("routeStopId") REFERENCES "RutaParada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvidence" ADD CONSTRAINT "DeliveryEvidence_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "EventoEnvio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvidence" ADD CONSTRAINT "DeliveryEvidence_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryEvidence" ADD CONSTRAINT "DeliveryEvidence_createdByDeviceId_fkey" FOREIGN KEY ("createdByDeviceId") REFERENCES "DriverDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SensitiveDataAccessLog" ADD CONSTRAINT "SensitiveDataAccessLog_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SensitiveDataAccessLog" ADD CONSTRAINT "SensitiveDataAccessLog_evidenceId_fkey" FOREIGN KEY ("evidenceId") REFERENCES "DeliveryEvidence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SensitiveDataAccessLog" ADD CONSTRAINT "SensitiveDataAccessLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SensitiveDataAccessLog" ADD CONSTRAINT "SensitiveDataAccessLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "DriverDevice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
