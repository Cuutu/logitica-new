import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "@/lib/db-url";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Conexiones por instancia serverless. El pooler de Supabase tiene un límite
 * total de clientes (200): con el default de pg (10) unas pocas instancias lo agotan.
 */
const POOL_MAX = 5;

function createPrismaClient() {
  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
    max: POOL_MAX,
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
  // Cachear siempre, también en producción: el proxy llama a esta función en
  // cada acceso a `prisma`, así que sin caché cada query creaba un cliente y
  // un pool de conexiones nuevos (EMAXCONN en el pooler).
  globalForPrisma.prisma ??= createPrismaClient();
  return globalForPrisma.prisma;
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
