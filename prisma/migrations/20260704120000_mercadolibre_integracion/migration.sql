-- AlterEnum
ALTER TYPE "IntegracionPlataforma" ADD VALUE 'MERCADOLIBRE';
ALTER TYPE "EnvioOrigen" ADD VALUE 'MERCADOLIBRE';

-- AlterTable
ALTER TABLE "Integracion" ADD COLUMN "refreshToken" TEXT;
ALTER TABLE "Integracion" ADD COLUMN "tokenExpiresAt" TIMESTAMP(3);
