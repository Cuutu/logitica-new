-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMIN', 'CHOFER');

-- CreateEnum
CREATE TYPE "EstadoEnvio" AS ENUM ('PENDIENTE', 'ASIGNADO', 'EN_CAMINO', 'ENTREGADO', 'FALLIDO', 'REPROGRAMADO');

-- CreateEnum
CREATE TYPE "EstadoRuta" AS ENUM ('EN_CURSO', 'FINALIZADA');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "rol" "Rol" NOT NULL DEFAULT 'CHOFER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Cliente" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "telefono" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cliente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chofer" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Chofer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Envio" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "clienteId" TEXT NOT NULL,
    "destinatario" TEXT NOT NULL,
    "telefono" TEXT,
    "direccion" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "notasEntrega" TEXT,
    "ventanaDesde" TIMESTAMP(3),
    "ventanaHasta" TIMESTAMP(3),
    "estado" "EstadoEnvio" NOT NULL DEFAULT 'PENDIENTE',
    "rutaId" TEXT,
    "orden" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Envio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoEnvio" (
    "id" TEXT NOT NULL,
    "envioId" TEXT NOT NULL,
    "estado" "EstadoEnvio" NOT NULL,
    "foto" TEXT,
    "nota" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoEnvio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ruta" (
    "id" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "EstadoRuta" NOT NULL DEFAULT 'EN_CURSO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ruta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Chofer_userId_key" ON "Chofer"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Envio_codigo_key" ON "Envio"("codigo");

-- CreateIndex
CREATE INDEX "Envio_estado_idx" ON "Envio"("estado");

-- CreateIndex
CREATE INDEX "Envio_rutaId_idx" ON "Envio"("rutaId");

-- CreateIndex
CREATE INDEX "Envio_clienteId_idx" ON "Envio"("clienteId");

-- CreateIndex
CREATE INDEX "EventoEnvio_envioId_idx" ON "EventoEnvio"("envioId");

-- CreateIndex
CREATE INDEX "Ruta_choferId_idx" ON "Ruta"("choferId");

-- CreateIndex
CREATE INDEX "Ruta_fecha_idx" ON "Ruta"("fecha");

-- AddForeignKey
ALTER TABLE "Chofer" ADD CONSTRAINT "Chofer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Envio" ADD CONSTRAINT "Envio_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Envio" ADD CONSTRAINT "Envio_rutaId_fkey" FOREIGN KEY ("rutaId") REFERENCES "Ruta"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventoEnvio" ADD CONSTRAINT "EventoEnvio_envioId_fkey" FOREIGN KEY ("envioId") REFERENCES "Envio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ruta" ADD CONSTRAINT "Ruta_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
