-- AlterTable
ALTER TABLE "Envio" ADD COLUMN "mlLastStatus" TEXT;
ALTER TABLE "Envio" ADD COLUMN "mlLastSubstatus" TEXT;

-- AlterTable
ALTER TABLE "MercadolibreWebhookEffect" ADD COLUMN "mlStatus" TEXT;
ALTER TABLE "MercadolibreWebhookEffect" ADD COLUMN "mlSubstatus" TEXT;
