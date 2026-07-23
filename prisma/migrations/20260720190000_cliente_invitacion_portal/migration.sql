-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "portalPendiente" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ClienteInvitacion" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "creadoPorId" TEXT,
    "usadoAt" TIMESTAMP(3),
    "userId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClienteInvitacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ClienteInvitacion_token_key" ON "ClienteInvitacion"("token");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ClienteInvitacion_userId_key" ON "ClienteInvitacion"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ClienteInvitacion_clienteId_idx" ON "ClienteInvitacion"("clienteId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ClienteInvitacion_logisticaId_idx" ON "ClienteInvitacion"("logisticaId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "ClienteInvitacion" ADD CONSTRAINT "ClienteInvitacion_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "ClienteInvitacion" ADD CONSTRAINT "ClienteInvitacion_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
