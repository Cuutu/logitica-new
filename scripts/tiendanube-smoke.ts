/**
 * Diagnóstico Tiendanube contra API real (sin UI).
 * Uso: npx tsx scripts/tiendanube-smoke.ts [integracionId]
 */
import { config } from "dotenv";
import { resolve } from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";
import { diagnoseTiendanubeIntegracion } from "../src/lib/tiendanube/diagnose";

config({ path: resolve(process.cwd(), ".env.local") });
config();

const integracionIdArg = process.argv[2]?.trim();

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
});
const prisma = new PrismaClient({ adapter });

async function main() {
  let integracionId = integracionIdArg;

  if (!integracionId) {
    const row = await prisma.integracion.findFirst({
      where: { plataforma: "TIENDANUBE", activa: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, storeName: true },
    });
    if (!row) {
      console.error("No hay integración TN activa. Pasá integracionId como argumento.");
      process.exit(1);
    }
    integracionId = row.id;
    console.log(`Usando integración: ${row.storeName ?? row.id}`);
  }

  const d = await diagnoseTiendanubeIntegracion(integracionId);
  console.log(JSON.stringify(d, null, 2));
  process.exit(d.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
