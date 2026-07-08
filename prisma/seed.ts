import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { geocodeAddress, geocodeDelay } from "../src/lib/geocoding";
import { normalizeDatabaseUrl } from "../src/lib/db-url";

const adapter = new PrismaPg({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
});
const prisma = new PrismaClient({ adapter });

async function main() {
  if (process.env.SEED_DEMO !== "true") {
    console.warn(
      "Seed omitido (SEED_DEMO≠true). Demo local: SEED_DEMO=true en .env y npm run db:seed",
    );
    return;
  }

  const adminPassword = await bcrypt.hash("admin123", 10);
  const choferPassword = await bcrypt.hash("chofer123", 10);
  const clientePassword = await bcrypt.hash("cliente123", 10);

  const supervisorPassword = await bcrypt.hash("super123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@reparto.local" },
    update: {},
    create: {
      email: "admin@reparto.local",
      password: adminPassword,
      nombre: "Admin Reparto",
      rol: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { email: "supervisor@reparto.local" },
    update: {},
    create: {
      email: "supervisor@reparto.local",
      password: supervisorPassword,
      nombre: "Supervisor Demo",
      rol: "SUPERVISOR",
    },
  });

  const choferUser = await prisma.user.upsert({
    where: { email: "chofer@reparto.local" },
    update: {},
    create: {
      email: "chofer@reparto.local",
      password: choferPassword,
      nombre: "Juan Chofer",
      rol: "CHOFER",
      chofer: {
        create: {
          telefono: "+5491112345678",
          activo: true,
        },
      },
    },
  });

  const cliente = await prisma.cliente.upsert({
    where: { id: "seed-cliente-1" },
    update: {},
    create: {
      id: "seed-cliente-1",
      nombre: "Tienda Demo",
      telefono: "+5491198765432",
      email: "tienda@demo.com",
    },
  });

  await prisma.user.upsert({
    where: { email: "cliente@reparto.local" },
    update: {},
    create: {
      email: "cliente@reparto.local",
      password: clientePassword,
      nombre: "Tienda Demo",
      rol: "CLIENTE",
      clienteId: cliente.id,
    },
  });

  const demos = [
    {
      codigo: "DEMO001",
      destinatario: "María García",
      telefono: "+5491122334455",
      email: "maria@ejemplo.com",
      direccion: "Av. Corrientes 1234, CABA",
    },
    {
      codigo: "DEMO002",
      destinatario: "Carlos López",
      telefono: "+5491155667788",
      email: "carlos@ejemplo.com",
      direccion: "Av. Santa Fe 567, CABA",
    },
  ];

  for (const demo of demos) {
    const coords = await geocodeAddress(demo.direccion);
    await prisma.envio.upsert({
      where: { codigo: demo.codigo },
      update: {
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
      },
      create: {
        codigo: demo.codigo,
        clienteId: cliente.id,
        destinatario: demo.destinatario,
        telefono: demo.telefono,
        email: demo.email,
        direccion: demo.direccion,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        estado: "PENDIENTE",
      },
    });
    await geocodeDelay();
  }

  console.log("Seed OK");
  console.log({ admin: admin.email, chofer: choferUser.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
