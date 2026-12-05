-- CreateEnum
CREATE TYPE "ReceptorTipo" AS ENUM ('TITULAR', 'FAMILIAR', 'PORTERO', 'VECINO', 'OTRO');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "passwordChangedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN     "seguimientoMostrarEmail" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seguimientoMostrarTelefono" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seguimientoMostrarWhatsapp" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ChoferInvitacion" ADD COLUMN     "revocadaAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Envio" ADD COLUMN     "avisoProximoAt" TIMESTAMP(3),
ADD COLUMN     "postergadoAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "EventoEnvio" ADD COLUMN     "receptorNombre" TEXT,
ADD COLUMN     "receptorTipo" "ReceptorTipo";

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "creadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

