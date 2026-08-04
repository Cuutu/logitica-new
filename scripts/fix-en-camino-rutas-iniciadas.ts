/**
 * Para rutas EN_CURSO de hoy con paquetes ASIGNADO:
 * los pasa a EN_CAMINO (como si el chofer hubiera iniciado).
 *
 * npx tsx scripts/fix-en-camino-rutas-iniciadas.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";
import { todayRange } from "../src/lib/rutas/chofer-dia";
import {
  iniciarRutaConEnviosEnCamino,
  isRutaIniciada,
} from "../src/lib/rutas/iniciar";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  }),
});

async function main() {
  const rutas = await prisma.ruta.findMany({
    where: {
      fecha: todayRange(),
      estado: { in: ["PLANIFICADA", "EN_CURSO"] },
      finishedAt: null,
      envios: { some: { estado: "ASIGNADO" } },
    },
    include: {
      chofer: { select: { user: { select: { nombre: true } } } },
      envios: {
        select: {
          id: true,
          estado: true,
          ventanaDesde: true,
          ventanaHasta: true,
        },
      },
    },
  });

  console.log(`Rutas con ASIGNADO hoy: ${rutas.length}`);

  for (const ruta of rutas) {
    const tieneProgreso = isRutaIniciada(ruta, ruta.envios);

    if (!tieneProgreso) {
      // EN_CURSO sin haber salido → queda planificada (badge correcto)
      if (ruta.estado === "EN_CURSO") {
        await prisma.ruta.update({
          where: { id: ruta.id },
          data: { estado: "PLANIFICADA" },
        });
        console.log(
          `· ${ruta.chofer.user.nombre}: EN_CURSO→PLANIFICADA (aún no salió)`,
        );
      } else {
        console.log(`· skip planificada ${ruta.chofer.user.nombre}`);
      }
      continue;
    }

    const result = await prisma.$transaction(async (tx) =>
      iniciarRutaConEnviosEnCamino(tx, {
        rutaId: ruta.id,
        choferId: ruta.choferId,
        envios: ruta.envios,
      }),
    );

    console.log(
      `✓ ${ruta.chofer.user.nombre}: ${result.envioIds.length} → EN_CAMINO`,
    );
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
