-- CreateTable
CREATE TABLE "AsignacionRegla" (
    "id" TEXT NOT NULL,
    "logisticaId" TEXT NOT NULL,
    "zonaId" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "prioridad" INTEGER NOT NULL DEFAULT 100,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AsignacionRegla_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AsignacionRegla_logisticaId_activo_idx" ON "AsignacionRegla"("logisticaId", "activo");

-- CreateIndex
CREATE INDEX "AsignacionRegla_zonaId_idx" ON "AsignacionRegla"("zonaId");

-- CreateIndex
CREATE INDEX "AsignacionRegla_choferId_idx" ON "AsignacionRegla"("choferId");

-- CreateIndex
CREATE UNIQUE INDEX "AsignacionRegla_logisticaId_zonaId_choferId_key" ON "AsignacionRegla"("logisticaId", "zonaId", "choferId");

-- AddForeignKey
ALTER TABLE "AsignacionRegla" ADD CONSTRAINT "AsignacionRegla_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRegla" ADD CONSTRAINT "AsignacionRegla_zonaId_fkey" FOREIGN KEY ("zonaId") REFERENCES "Zona"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionRegla" ADD CONSTRAINT "AsignacionRegla_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
