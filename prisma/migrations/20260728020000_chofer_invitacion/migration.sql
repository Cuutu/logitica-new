-- CreateTable
CREATE TABLE "ChoferInvitacion" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "creadoPorId" TEXT,
    "usadoAt" TIMESTAMP(3),
    "userId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChoferInvitacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChoferInvitacion_token_key" ON "ChoferInvitacion"("token");

-- CreateIndex
CREATE UNIQUE INDEX "ChoferInvitacion_userId_key" ON "ChoferInvitacion"("userId");

-- CreateIndex
CREATE INDEX "ChoferInvitacion_logisticaId_idx" ON "ChoferInvitacion"("logisticaId");

-- AddForeignKey
ALTER TABLE "ChoferInvitacion" ADD CONSTRAINT "ChoferInvitacion_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
