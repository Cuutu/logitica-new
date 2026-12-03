-- CreateEnum
CREATE TYPE "EstadoOnboarding" AS ENUM ('CUENTA_CREADA', 'ACCESO_ACTIVADO', 'CONFIGURACION_INICIADA', 'PRIMER_PAQUETE_CARGADO', 'PRIMERA_RUTA_DESPACHADA', 'PRIMERA_ENTREGA_COMPLETADA', 'CLIENTE_ACTIVO', 'CLIENTE_EN_RIESGO');

-- CreateEnum
CREATE TYPE "CanalIngresoEsperado" AS ENUM ('MANUAL', 'CSV', 'TIENDANUBE', 'MERCADOLIBRE', 'OTRO');

-- CreateEnum
CREATE TYPE "OnboardingRiesgo" AS ENUM ('BAJO', 'MEDIO', 'ALTO');

-- CreateEnum
CREATE TYPE "OnboardingAccionEstado" AS ENUM ('PENDIENTE', 'RESUELTA', 'DESCARTADA', 'CONTACTADA');

-- CreateEnum
CREATE TYPE "OnboardingRegla" AS ENUM ('SIN_LOGIN', 'SIN_PRIMER_PAQUETE', 'CSV_ERROR', 'SIN_CHOFER_O_RUTA', 'PRIMERA_ENTREGA', 'SIN_REOPERAR', 'ACTIVO_INACTIVO');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastLoginAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "LogisticaOnboarding" (
    "id" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "estado" "EstadoOnboarding" NOT NULL DEFAULT 'CUENTA_CREADA',
    "hitoAlcanzado" "EstadoOnboarding" NOT NULL DEFAULT 'CUENTA_CREADA',
    "porcentajeAvance" INTEGER NOT NULL DEFAULT 0,
    "pasoBloqueado" "EstadoOnboarding",
    "riesgoNivel" "OnboardingRiesgo" NOT NULL DEFAULT 'BAJO',
    "enRiesgoMotivo" TEXT,
    "volumenMensualEstimado" INTEGER,
    "canalIngresoEsperado" "CanalIngresoEsperado",
    "responsableComercialUserId" TEXT,
    "proximaAccion" TEXT,
    "primerLoginAt" TIMESTAMP(3),
    "primerLoginUserId" TEXT,
    "configuracionIniciadaAt" TIMESTAMP(3),
    "configuracionSenal" TEXT,
    "primerPaqueteAt" TIMESTAMP(3),
    "primerPaqueteId" TEXT,
    "primeraRutaDespachadaAt" TIMESTAMP(3),
    "primeraRutaId" TEXT,
    "primeraEntregaAt" TIMESTAMP(3),
    "primerEnvioEntregadoId" TEXT,
    "clienteActivoAt" TIMESTAMP(3),
    "envioRecurrenciaId" TEXT,
    "ultimaOperacionAt" TIMESTAMP(3),
    "paquetesOperados" INTEGER NOT NULL DEFAULT 0,
    "paquetesCargados" INTEGER NOT NULL DEFAULT 0,
    "reconciliadoAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LogisticaOnboarding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnboardingEvento" (
    "id" TEXT NOT NULL,
    "onboardingId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "desdeEstado" "EstadoOnboarding",
    "haciaEstado" "EstadoOnboarding",
    "senal" TEXT NOT NULL,
    "detalle" TEXT,
    "payload" JSONB,
    "dedupeKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OnboardingEvento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnboardingAccion" (
    "id" TEXT NOT NULL,
    "onboardingId" TEXT NOT NULL,
    "regla" "OnboardingRegla" NOT NULL,
    "estado" "OnboardingAccionEstado" NOT NULL DEFAULT 'PENDIENTE',
    "dedupeKey" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "mensajeSugerido" TEXT NOT NULL,
    "enlaceRelativo" TEXT,
    "payload" JSONB,
    "disparadaAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resueltaAt" TIMESTAMP(3),
    "descartadaAt" TIMESTAMP(3),
    "contactadaAt" TIMESTAMP(3),
    "resueltoPorId" TEXT,
    "notas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingAccion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LogisticaOnboarding_logisticaId_key" ON "LogisticaOnboarding"("logisticaId");

-- CreateIndex
CREATE INDEX "LogisticaOnboarding_estado_idx" ON "LogisticaOnboarding"("estado");

-- CreateIndex
CREATE INDEX "LogisticaOnboarding_riesgoNivel_idx" ON "LogisticaOnboarding"("riesgoNivel");

-- CreateIndex
CREATE INDEX "LogisticaOnboarding_responsableComercialUserId_idx" ON "LogisticaOnboarding"("responsableComercialUserId");

-- CreateIndex
CREATE INDEX "LogisticaOnboarding_ultimaOperacionAt_idx" ON "LogisticaOnboarding"("ultimaOperacionAt");

-- CreateIndex
CREATE INDEX "LogisticaOnboarding_primeraEntregaAt_idx" ON "LogisticaOnboarding"("primeraEntregaAt");

-- CreateIndex
CREATE INDEX "OnboardingEvento_onboardingId_createdAt_idx" ON "OnboardingEvento"("onboardingId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingEvento_onboardingId_dedupeKey_key" ON "OnboardingEvento"("onboardingId", "dedupeKey");

-- CreateIndex
CREATE INDEX "OnboardingAccion_estado_disparadaAt_idx" ON "OnboardingAccion"("estado", "disparadaAt");

-- CreateIndex
CREATE INDEX "OnboardingAccion_regla_estado_idx" ON "OnboardingAccion"("regla", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "OnboardingAccion_onboardingId_dedupeKey_key" ON "OnboardingAccion"("onboardingId", "dedupeKey");

-- CreateIndex
CREATE INDEX "User_lastLoginAt_idx" ON "User"("lastLoginAt");

-- AddForeignKey
ALTER TABLE "LogisticaOnboarding" ADD CONSTRAINT "LogisticaOnboarding_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LogisticaOnboarding" ADD CONSTRAINT "LogisticaOnboarding_responsableComercialUserId_fkey" FOREIGN KEY ("responsableComercialUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingEvento" ADD CONSTRAINT "OnboardingEvento_onboardingId_fkey" FOREIGN KEY ("onboardingId") REFERENCES "LogisticaOnboarding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingAccion" ADD CONSTRAINT "OnboardingAccion_onboardingId_fkey" FOREIGN KEY ("onboardingId") REFERENCES "LogisticaOnboarding"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnboardingAccion" ADD CONSTRAINT "OnboardingAccion_resueltoPorId_fkey" FOREIGN KEY ("resueltoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
