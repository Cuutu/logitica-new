/**
 * Seguridad para tests de integración Postgres.
 *
 * Reglas:
 * - CI: solo localhost (service container en Actions).
 * - Local: obligatorio INTEGRATION_DATABASE_URL (base de test dedicada).
 * - Nunca correr integración contra DATABASE_URL de staging/Muff sin override explícito.
 */

function parseDbHost(url: string): string | null {
  try {
    const normalized = url.replace(/^postgresql:\/\//, "http://");
    return new URL(normalized).hostname || null;
  } catch {
    return null;
  }
}

function parseDbName(url: string): string | null {
  try {
    const normalized = url.replace(/^postgresql:\/\//, "http://");
    const path = new URL(normalized).pathname.replace(/^\//, "");
    return path.split("?")[0] || null;
  } catch {
    return null;
  }
}

function urlsEquivalent(a: string, b: string): boolean {
  return a.trim() === b.trim();
}

/**
 * ¿URL apunta a la base de staging/Muff que no debe usarse para integración?
 */
export function isBlockedStagingDatabaseUrl(url: string): boolean {
  const trimmed = url.trim();
  const stagingFingerprint = process.env.STAGING_DATABASE_URL?.trim();
  if (stagingFingerprint && urlsEquivalent(trimmed, stagingFingerprint)) {
    return true;
  }

  const host = parseDbHost(trimmed)?.toLowerCase() ?? "";
  const db = parseDbName(trimmed)?.toLowerCase() ?? "";

  if (host.includes("neon.tech") && db === "neondb") {
    const allow =
      process.env.INTEGRATION_ALLOW_STAGING === "1" ||
      /test|integration|preflight/i.test(trimmed);
    return !allow;
  }

  return false;
}

export function resolveIntegrationDatabaseUrl(): string {
  const ci = process.env.CI === "true";
  const integrationUrl = process.env.INTEGRATION_DATABASE_URL?.trim();
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (ci) {
    const url = integrationUrl ?? databaseUrl;
    if (!url) {
      throw new Error(
        "[pg-integration] CI sin DATABASE_URL. El workflow debe setear Postgres local.",
      );
    }
    const host = parseDbHost(url);
    if (host !== "localhost" && host !== "127.0.0.1") {
      throw new Error(
        `[pg-integration] CI bloqueado: integración solo contra localhost, recibido host=${host ?? "?"}.`,
      );
    }
    return url;
  }

  if (!integrationUrl) {
    throw new Error(
      "[pg-integration] BLOQUEADO: definí INTEGRATION_DATABASE_URL con una base de TEST " +
        "(Neon branch dedicado o Postgres Docker local). " +
        "No uses DATABASE_URL de staging/Muff. Ver src/lib/mercadolibre/README.md",
    );
  }

  if (databaseUrl && urlsEquivalent(databaseUrl, integrationUrl)) {
    if (isBlockedStagingDatabaseUrl(integrationUrl)) {
      throw new Error(
        "[pg-integration] BLOQUEADO: INTEGRATION_DATABASE_URL coincide con staging Neon (neondb). " +
          "Creá un branch Neon de test o Docker local. " +
          "Override no recomendado: INTEGRATION_ALLOW_STAGING=1",
      );
    }
  }

  if (isBlockedStagingDatabaseUrl(integrationUrl)) {
    throw new Error(
      "[pg-integration] BLOQUEADO: INTEGRATION_DATABASE_URL parece staging/production. " +
        "Usá branch test o localhost. Override: INTEGRATION_ALLOW_STAGING=1",
    );
  }

  return integrationUrl;
}

/**
 * Configura DATABASE_URL para Prisma y valida que sea seguro correr integración.
 * Llamar antes de importar `@/lib/prisma`.
 */
export function configureIntegrationDatabase() {
  const url = resolveIntegrationDatabaseUrl();
  process.env.DATABASE_URL = url;
}

export function requireIntegrationGate(flag: "ML_PG_INTEGRATION" | "TN_PG_INTEGRATION") {
  const expected = flag === "ML_PG_INTEGRATION" ? "1" : "1";
  const actual = process.env[flag];
  if (actual !== expected) {
    throw new Error(
      `[pg-integration] Gate ${flag} no seteado. Usá npm run test:integration:${flag === "ML_PG_INTEGRATION" ? "ml" : "tn"}.`,
    );
  }
}
