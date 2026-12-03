-- CreateEnum
CREATE TYPE "PedidoIntegracionEstado" AS ENUM ('PENDIENTE_REVISION', 'ENVIADO', 'DESCARTADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "PedidoIntegracion" (
    "id" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "integracionId" TEXT NOT NULL,
    "plataforma" "IntegracionPlataforma" NOT NULL,
    "externalId" TEXT NOT NULL,
    "externalFulfillmentId" TEXT NOT NULL DEFAULT '',
    "externalOrderNumber" TEXT,
    "destinatario" TEXT NOT NULL,
    "telefono" TEXT,
    "email" TEXT,
    "direccion" TEXT NOT NULL,
    "notasEntrega" TEXT,
    "estado" "PedidoIntegracionEstado" NOT NULL DEFAULT 'PENDIENTE_REVISION',
    "envioId" TEXT,
    "canceladoMotivo" TEXT,
    "canceladoAt" TIMESTAMP(3),
    "enviadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PedidoIntegracion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PedidoIntegracion_envioId_key" ON "PedidoIntegracion"("envioId");

-- CreateIndex
CREATE INDEX "PedidoIntegracion_clienteId_estado_idx" ON "PedidoIntegracion"("clienteId", "estado");

-- CreateIndex
CREATE INDEX "PedidoIntegracion_integracionId_estado_idx" ON "PedidoIntegracion"("integracionId", "estado");

-- CreateIndex
CREATE INDEX "PedidoIntegracion_estado_createdAt_idx" ON "PedidoIntegracion"("estado", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PedidoIntegracion_integracionId_externalId_externalFulfillmentId_key" ON "PedidoIntegracion"("integracionId", "externalId", "externalFulfillmentId");

-- AddForeignKey
ALTER TABLE "PedidoIntegracion" ADD CONSTRAINT "PedidoIntegracion_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoIntegracion" ADD CONSTRAINT "PedidoIntegracion_integracionId_fkey" FOREIGN KEY ("integracionId") REFERENCES "Integracion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PedidoIntegracion" ADD CONSTRAINT "PedidoIntegracion_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE SET NULL ON UPDATE CASCADE;
