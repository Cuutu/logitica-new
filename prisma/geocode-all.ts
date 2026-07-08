import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { geocodeAddress, geocodeDelay } from "../src/lib/geocoding";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const sinCoords = await prisma.envio.findMany({
    where: { OR: [{ lat: null }, { lng: null }] },
    select: { id: true, direccion: true },
  });

  console.log(`${sinCoords.length} envíos sin coordenadas`);

  for (let i = 0; i < sinCoords.length; i++) {
    const envio = sinCoords[i];
    const coords = await geocodeAddress(envio.direccion);
    if (coords) {
      await prisma.envio.update({
        where: { id: envio.id },
        data: { lat: coords.lat, lng: coords.lng },
      });
      console.log(`OK: ${envio.direccion}`);
    } else {
      console.log(`FAIL: ${envio.direccion}`);
    }
    if (i < sinCoords.length - 1) await geocodeDelay();
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
