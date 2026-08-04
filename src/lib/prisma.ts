import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "@/lib/db-url";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  });
  return new PrismaClient({ adapter });
}

/** Tras `prisma generate`, el singleton en global puede quedar sin modelos nuevos. */
function isStalePrismaClient(client: PrismaClient) {
  return (
    typeof (client as { zona?: unknown }).zona === "undefined" ||
    typeof (client as { liquidacionPlatform?: unknown }).liquidacionPlatform ===
      "undefined"
  );
}

function getOrCreatePrismaClient() {
  const existing = globalForPrisma.prisma;
  if (existing && isStalePrismaClient(existing)) {
    void existing.$disconnect().catch(() => undefined);
    globalForPrisma.prisma = undefined;
  }
  const client = globalForPrisma.prisma ?? createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }
  return client;
}

/**
 * Proxy: cada acceso revalida stale client (HMR / prisma generate).
 * Evita `prisma.zona` undefined con singleton viejo en globalThis.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, _receiver) {
    const client = getOrCreatePrismaClient();
    const value = Reflect.get(client, prop, client);
    if (typeof value === "function") {
      return value.bind(client);
    }
    return value;
  },
});
