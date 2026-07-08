-- DropIndex
DROP INDEX "User_clienteId_key";

-- AlterTable
ALTER TABLE "Cliente" ADD COLUMN "tarifaPorEnvio" DECIMAL(10,2);

-- CreateIndex
CREATE INDEX "User_clienteId_idx" ON "User"("clienteId");

-- CreateTable
CREATE TABLE "LiquidacionCliente" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "periodoDesde" TIMESTAMP(3) NOT NULL,
    "periodoHasta" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoLiquidacion" NOT NULL DEFAULT 'BORRADOR',
    "total" DECIMAL(10,2) NOT NULL,
    "entregas" INTEGER NOT NULL,
    "fallidos" INTEGER NOT NULL,
    "tarifaUnit" DECIMAL(10,2) NOT NULL,
    "notas" TEXT,
    "cerradaAt" TIMESTAMP(3),
    "pagadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiquidacionCliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LiquidacionCliente_clienteId_periodoDesde_idx" ON "LiquidacionCliente"("clienteId", "periodoDesde");

-- CreateIndex
CREATE INDEX "LiquidacionCliente_estado_idx" ON "LiquidacionCliente"("estado");

-- AddForeignKey
ALTER TABLE "LiquidacionCliente" ADD CONSTRAINT "LiquidacionCliente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;
