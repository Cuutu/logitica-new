-- CreateTable
CREATE TABLE "AsignacionReglaChofer" (
    "id" TEXT NOT NULL,
    "reglaId" TEXT NOT NULL,
    "choferId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AsignacionReglaChofer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AsignacionReglaChofer_choferId_idx" ON "AsignacionReglaChofer"("choferId");

-- CreateIndex
CREATE UNIQUE INDEX "AsignacionReglaChofer_reglaId_choferId_key" ON "AsignacionReglaChofer"("reglaId", "choferId");

-- AddForeignKey
ALTER TABLE "AsignacionReglaChofer" ADD CONSTRAINT "AsignacionReglaChofer_reglaId_fkey" FOREIGN KEY ("reglaId") REFERENCES "AsignacionRegla"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AsignacionReglaChofer" ADD CONSTRAINT "AsignacionReglaChofer_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "Chofer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: 1 miembro por regla existente
INSERT INTO "AsignacionReglaChofer" ("id", "reglaId", "choferId", "createdAt")
SELECT gen_random_uuid()::text, "id", "choferId", CURRENT_TIMESTAMP
FROM "AsignacionRegla"
ON CONFLICT DO NOTHING;
