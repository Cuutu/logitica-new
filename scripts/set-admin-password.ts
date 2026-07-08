/**
 * Cambiar contraseña de un usuario admin/chofer en prod.
 * Uso: npx tsx scripts/set-admin-password.ts admin@reparto.local MiClaveSegura123
 */
import { config } from "dotenv";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env.production") });
config();

const email = process.argv[2]?.trim();
const password = process.argv[3];

if (!email || !password || password.length < 8) {
  console.error("Uso: npx tsx scripts/set-admin-password.ts email@dominio.com ClaveMin8");
  process.exit(1);
}

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
});
const prisma = new PrismaClient({ adapter });

const hash = await bcrypt.hash(password, 10);
const user = await prisma.user.update({
  where: { email },
  data: { password: hash },
  select: { email: true, rol: true, nombre: true },
});

console.log(`OK — contraseña actualizada para ${user.nombre} (${user.email}, ${user.rol})`);
await prisma.$disconnect();
