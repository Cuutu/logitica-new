import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "prisma/migrations/20260722190000_mobile_driver_backend_foundation/migration.sql",
);
const downPath = resolve(
  process.cwd(),
  "prisma/migrations/20260722190000_mobile_driver_backend_foundation/down.sql",
);

describe("mobile driver migration", () => {
  const sql = readFileSync(migrationPath, "utf8");

  it("is additive for legacy Ruta and Envio contracts", () => {
    expect(sql).toContain("ADD VALUE IF NOT EXISTS 'PLANIFICADA'");
    expect(sql).toContain('ADD COLUMN "startedAt"');
    expect(sql).toContain('CREATE TABLE "RutaParada"');
    expect(sql).not.toMatch(/DROP\s+(TABLE|COLUMN)\s+"?(Ruta|Envio)/i);
    expect(sql).not.toMatch(/RENAME\s+(TABLE|COLUMN)/i);
    expect(sql).not.toMatch(/UPDATE\s+"(Ruta|Envio)"/i);
  });

  it("preserves the legacy route default and scopes active uniqueness to started routes", () => {
    expect(sql).not.toMatch(/ALTER TABLE "Ruta"[^;]*ALTER COLUMN "estado"/i);
    expect(sql).toContain('WHERE "estado" = \'EN_CURSO\' AND "startedAt" IS NOT NULL');
  });

  it("creates all requested foundation tables", () => {
    for (const table of [
      "RutaParada",
      "MobileCommand",
      "OperationalConflict",
      "DeliveryEvidence",
      "SensitiveDataAccessLog",
      "DriverDevice",
      "MobileSession",
    ]) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
    expect(sql).toContain('CONSTRAINT "DeliveryEvidence_active_payload_check"');
    expect(sql).toContain('"dniLast4" ~ \'^[0-9]{4}$\'');
  });

  it("ships an explicit manual rollback", () => {
    const down = readFileSync(downPath, "utf8");
    expect(down).toContain('DROP TABLE IF EXISTS "DeliveryEvidence"');
    expect(down).toContain('CREATE TYPE "EstadoRuta_legacy"');
    expect(down).toContain("no Ruta row with estado PLANIFICADA");
  });
});
