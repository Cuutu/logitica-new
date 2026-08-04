-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN "logisticaId" TEXT;

-- CreateIndex
CREATE INDEX "AuditLog_logisticaId_createdAt_idx" ON "AuditLog"("logisticaId", "createdAt");

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: logs de usuarios con logística
UPDATE "AuditLog" AS a
SET "logisticaId" = u."logisticaId"
FROM "User" AS u
WHERE a."userId" = u.id
  AND u."logisticaId" IS NOT NULL
  AND a."logisticaId" IS NULL;
