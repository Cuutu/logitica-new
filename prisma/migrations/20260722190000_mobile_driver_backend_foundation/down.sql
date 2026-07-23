-- Manual rollback. Prisma does not execute down migrations automatically.
-- Preconditions: no production use and no Ruta row with estado PLANIFICADA.

DROP TABLE IF EXISTS "SensitiveDataAccessLog";
DROP TABLE IF EXISTS "DeliveryEvidence";
DROP TABLE IF EXISTS "OperationalConflict";
DROP TABLE IF EXISTS "MobileCommand";
DROP TABLE IF EXISTS "MobileSession";
DROP TABLE IF EXISTS "DriverDevice";
DROP TABLE IF EXISTS "RutaParada";

DROP INDEX IF EXISTS "Ruta_one_mobile_active_per_chofer_key";
DROP INDEX IF EXISTS "Ruta_startedByUserId_idx";
DROP INDEX IF EXISTS "Ruta_finishedByUserId_idx";

ALTER TABLE "Ruta"
  DROP CONSTRAINT IF EXISTS "Ruta_startedByUserId_fkey",
  DROP CONSTRAINT IF EXISTS "Ruta_finishedByUserId_fkey",
  DROP COLUMN IF EXISTS "startedAt",
  DROP COLUMN IF EXISTS "finishedAt",
  DROP COLUMN IF EXISTS "startedByUserId",
  DROP COLUMN IF EXISTS "finishedByUserId",
  DROP COLUMN IF EXISTS "version";

DROP TYPE IF EXISTS "SensitiveDataAction";
DROP TYPE IF EXISTS "DriverDevicePlatform";
DROP TYPE IF EXISTS "OperationalConflictStatus";
DROP TYPE IF EXISTS "MobileCommandStatus";
DROP TYPE IF EXISTS "MobileCommandType";
DROP TYPE IF EXISTS "EstadoRutaParada";

ALTER TABLE "Ruta" ALTER COLUMN "estado" DROP DEFAULT;
CREATE TYPE "EstadoRuta_legacy" AS ENUM ('EN_CURSO', 'FINALIZADA');
ALTER TABLE "Ruta" ALTER COLUMN "estado" TYPE "EstadoRuta_legacy" USING ("estado"::text::"EstadoRuta_legacy");
DROP TYPE "EstadoRuta";
ALTER TYPE "EstadoRuta_legacy" RENAME TO "EstadoRuta";
ALTER TABLE "Ruta" ALTER COLUMN "estado" SET DEFAULT 'EN_CURSO';
