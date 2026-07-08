ALTER TYPE "Rol" ADD VALUE IF NOT EXISTS 'SUPERADMIN';

CREATE TABLE "Logistica" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Logistica_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Logistica_slug_key" ON "Logistica"("slug");

INSERT INTO "Logistica" ("id", "slug", "nombre", "activa", "createdAt")
VALUES ('logistica-principal', 'principal', 'Logística Principal', true, CURRENT_TIMESTAMP);

ALTER TABLE "Cliente" ADD COLUMN "logisticaId" TEXT;
UPDATE "Cliente" SET "logisticaId" = 'logistica-principal' WHERE "logisticaId" IS NULL;
ALTER TABLE "Cliente" ALTER COLUMN "logisticaId" SET NOT NULL;
CREATE INDEX "Cliente_logisticaId_idx" ON "Cliente"("logisticaId");
ALTER TABLE "Cliente" ADD CONSTRAINT "Cliente_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Chofer" ADD COLUMN "logisticaId" TEXT;
UPDATE "Chofer" SET "logisticaId" = 'logistica-principal' WHERE "logisticaId" IS NULL;
ALTER TABLE "Chofer" ALTER COLUMN "logisticaId" SET NOT NULL;
CREATE INDEX "Chofer_logisticaId_idx" ON "Chofer"("logisticaId");
ALTER TABLE "Chofer" ADD CONSTRAINT "Chofer_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "User" ADD COLUMN "logisticaId" TEXT;
CREATE INDEX "User_logisticaId_idx" ON "User"("logisticaId");
ALTER TABLE "User" ADD CONSTRAINT "User_logisticaId_fkey" FOREIGN KEY ("logisticaId") REFERENCES "Logistica"("id") ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "User"
SET "logisticaId" = 'logistica-principal'
WHERE "rol" IN ('ADMIN', 'SUPERVISOR', 'CHOFER');

UPDATE "User" u
SET "logisticaId" = c."logisticaId"
FROM "Cliente" c
WHERE u."clienteId" = c."id" AND u."rol" = 'CLIENTE';
