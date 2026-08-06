-- Enums
CREATE TYPE "TipoOrigenEnvio" AS ENUM ('CLIENTE', 'PARTICULAR');
CREATE TYPE "PagadorEnvio" AS ENUM ('REMITENTE', 'DESTINATARIO');
CREATE TYPE "MedioPagoEnvio" AS ENUM ('EFECTIVO', 'TRANSFERENCIA', 'MERCADO_PAGO', 'TARJETA', 'OTRO');
CREATE TYPE "EstadoCobroEnvio" AS ENUM ('PENDIENTE', 'COBRADO', 'ANULADO', 'REINTEGRADO');
CREATE TYPE "EstadoRendicionChofer" AS ENUM ('BORRADOR', 'PENDIENTE', 'CONFIRMADA', 'OBSERVADA', 'ANULADA');

-- Cliente interno
ALTER TABLE "Cliente" ADD COLUMN "systemKey" TEXT;
CREATE UNIQUE INDEX "Cliente_logisticaId_systemKey_key" ON "Cliente"("logisticaId", "systemKey");

-- Envio particular / cobro snapshot
ALTER TABLE "Envio" ADD COLUMN "tipoOrigen" "TipoOrigenEnvio" NOT NULL DEFAULT 'CLIENTE';
ALTER TABLE "Envio" ADD COLUMN "documentoDestinatario" TEXT;
ALTER TABLE "Envio" ADD COLUMN "precioServicio" DECIMAL(10,2);
ALTER TABLE "Envio" ADD COLUMN "pagador" "PagadorEnvio";
ALTER TABLE "Envio" ADD COLUMN "medioPagoPrevisto" "MedioPagoEnvio";
ALTER TABLE "Envio" ADD COLUMN "estadoCobro" "EstadoCobroEnvio";
ALTER TABLE "Envio" ADD COLUMN "remitenteNombre" TEXT;
ALTER TABLE "Envio" ADD COLUMN "remitenteTelefono" TEXT;
ALTER TABLE "Envio" ADD COLUMN "requiereRendicion" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Envio" ADD COLUMN "cobradoAt" TIMESTAMP(3);
ALTER TABLE "Envio" ADD COLUMN "cobradoImporte" DECIMAL(10,2);
ALTER TABLE "Envio" ADD COLUMN "medioPagoReal" "MedioPagoEnvio";
ALTER TABLE "Envio" ADD COLUMN "cobroObservacion" TEXT;
ALTER TABLE "Envio" ADD COLUMN "cobroComprobanteUrl" TEXT;
ALTER TABLE "Envio" ADD COLUMN "entregadoSinCobrarMotivo" TEXT;

CREATE INDEX "Envio_tipoOrigen_idx" ON "Envio"("tipoOrigen");
CREATE INDEX "Envio_estadoCobro_idx" ON "Envio"("estadoCobro");

-- EnvioCobro
CREATE TABLE "EnvioCobro" (
    "id" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "estadoAnterior" "EstadoCobroEnvio",
    "estadoNuevo" "EstadoCobroEnvio" NOT NULL,
    "importe" DECIMAL(10,2),
    "medioPago" "MedioPagoEnvio",
    "observacion" TEXT,
    "motivo" TEXT,
    "comprobanteUrl" TEXT,
    "requiereRendicion" BOOLEAN NOT NULL DEFAULT false,
    "rendicionKey" TEXT,
    "userId" TEXT,
    "choferId" TEXT,
    "cobradoAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EnvioCobro_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EnvioCobro_rendicionKey_key" ON "EnvioCobro"("rendicionKey");
CREATE INDEX "EnvioCobro_envioId_createdAt_idx" ON "EnvioCobro"("envioId", "createdAt");
CREATE INDEX "EnvioCobro_logisticaId_createdAt_idx" ON "EnvioCobro"("logisticaId", "createdAt");
CREATE INDEX "EnvioCobro_choferId_requiereRendicion_idx" ON "EnvioCobro"("choferId", "requiereRendicion");

ALTER TABLE "EnvioCobro" ADD CONSTRAINT "EnvioCobro_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnvioCobro" ADD CONSTRAINT "EnvioCobro_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnvioCobro" ADD CONSTRAINT "EnvioCobro_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnvioCobro" ADD CONSTRAINT "EnvioCobro_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RendicionChofer
CREATE TABLE "RendicionChofer" (
    "id" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "periodoDesde" TIMESTAMP(3) NOT NULL,
    "periodoHasta" TIMESTAMP(3) NOT NULL,
    "importeEsperado" DECIMAL(10,2) NOT NULL,
    "importeRendido" DECIMAL(10,2) NOT NULL,
    "diferencia" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoRendicionChofer" NOT NULL DEFAULT 'BORRADOR',
    "observaciones" TEXT,
    "confirmadaAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RendicionChofer_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RendicionChofer_logisticaId_createdAt_idx" ON "RendicionChofer"("logisticaId", "createdAt");
CREATE INDEX "RendicionChofer_choferId_createdAt_idx" ON "RendicionChofer"("choferId", "createdAt");
CREATE INDEX "RendicionChofer_estado_idx" ON "RendicionChofer"("estado");

ALTER TABLE "RendicionChofer" ADD CONSTRAINT "RendicionChofer_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RendicionChofer" ADD CONSTRAINT "RendicionChofer_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RendicionChoferItem" (
    "id" TEXT NOT NULL,
    "rendicionId" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "cobroId" TEXT NOT NULL,
    "importe" DECIMAL(10,2) NOT NULL,
    "cobradoAt" TIMESTAMP(3) NOT NULL,
    "medioPago" "MedioPagoEnvio",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RendicionChoferItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RendicionChoferItem_cobroId_key" ON "RendicionChoferItem"("cobroId");
CREATE INDEX "RendicionChoferItem_rendicionId_idx" ON "RendicionChoferItem"("rendicionId");
CREATE INDEX "RendicionChoferItem_envioId_idx" ON "RendicionChoferItem"("envioId");

ALTER TABLE "RendicionChoferItem" ADD CONSTRAINT "RendicionChoferItem_rendicionId_fkey" FOREIGN KEY ("rendicionId") REFERENCES "RendicionChofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RendicionChoferItem" ADD CONSTRAINT "RendicionChoferItem_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RendicionChoferItem" ADD CONSTRAINT "RendicionChoferItem_cobroId_fkey" FOREIGN KEY ("cobroId") REFERENCES "EnvioCobro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
