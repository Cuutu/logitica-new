import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { backfillEnvioCoordsAwait } from "../src/lib/import-geocode";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const pendientes = await prisma.envio.findMany({
    where: {
      OR: [
        { lat: null },
        { lng: null },
        { barrio: null, localidad: null },
      ],
    },
    select: { id: true, direccion: true, barrio: true, localidad: true },
    orderBy: { createdAt: "asc" },
  });

  console.log(`${pendientes.length} envíos para geocodificar / enriquecer`);

  for (let i = 0; i < pendientes.length; i++) {
    const envio = pendientes[i];
    await backfillEnvioCoordsAwait([envio.id]);
    console.log(
      `${i + 1}/${pendientes.length} OK: ${envio.direccion.slice(0, 80)}`,
    );
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
