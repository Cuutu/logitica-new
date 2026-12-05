/**
 * Datos de QA aislados para probar en staging (logística "QA mejoras").
 * Idempotente: cada corrida deja la logística de QA en el mismo estado inicial
 * (borra sus envíos y rutas y resetea contraseñas). No toca otras logísticas.
 *
 *   DATABASE_URL=<staging> npx tsx scripts/qa-staging.ts
 *
 * Cuentas de prueba (solo staging/local):
 *   admin   qa-admin@reparto.local   / qa-admin-123
 *   chofer  qa-chofer@reparto.local  / qa-chofer-123
 *   tienda  qa-tienda@reparto.local  / qa-tienda-123
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";
import { addDaysToDateKey, dateKeyAr } from "../src/lib/timezone-ar";

const url = process.env.DATABASE_URL!;
if (/supabase|pooler\.supabase/i.test(url)) {
  throw new Error("Esto es para staging: DATABASE_URL apunta a Supabase (producción).");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: normalizeDatabaseUrl(url) }),
});

const SLUG = "qa-mejoras";
const CUENTAS = {
  admin: { email: "qa-admin@reparto.local", password: "qa-admin-123", nombre: "Admin QA" },
  chofer: { email: "qa-chofer@reparto.local", password: "qa-chofer-123", nombre: "Chofer QA" },
  tienda: { email: "qa-tienda@reparto.local", password: "qa-tienda-123", nombre: "Tienda QA" },
};

function mediodiaAr(dateKey: string) {
  return new Date(`${dateKey}T12:00:00-03:00`);
}

async function main() {
  const logistica = await prisma.logistica.upsert({
    where: { slug: SLUG },
    update: { nombre: "QA mejoras", activa: true },
    create: { slug: SLUG, nombre: "QA mejoras" },
  });

  const cliente = await prisma.cliente.upsert({
    where: { id: "qa-mejoras-cliente" },
    update: {
      logisticaId: logistica.id,
      nombre: "Tienda QA",
      telefono: "11 5555-0199",
      email: "tienda-qa@example.com",
      seguimientoMostrarWhatsapp: false,
      seguimientoMostrarTelefono: false,
      seguimientoMostrarEmail: false,
    },
    create: {
      id: "qa-mejoras-cliente",
      logisticaId: logistica.id,
      nombre: "Tienda QA",
      telefono: "11 5555-0199",
      email: "tienda-qa@example.com",
    },
  });

  const usuarios: Record<keyof typeof CUENTAS, string> = {
    admin: "",
    chofer: "",
    tienda: "",
  };
  for (const [key, c] of Object.entries(CUENTAS) as [keyof typeof CUENTAS, (typeof CUENTAS)["admin"]][]) {
    const hash = await bcrypt.hash(c.password, 10);
    const rol = key === "admin" ? "ADMIN" : key === "chofer" ? "CHOFER" : "CLIENTE";
    const data = {
      password: hash,
      nombre: c.nombre,
      rol,
      activo: true,
      logisticaId: logistica.id,
      clienteId: key === "tienda" ? cliente.id : null,
      passwordChangedAt: null,
    } as const;
    const u = await prisma.user.upsert({
      where: { email: c.email },
      update: data,
      create: { email: c.email, ...data },
    });
    usuarios[key] = u.id;
    await prisma.passwordResetToken.deleteMany({ where: { userId: u.id } });
    await prisma.mobileSession.deleteMany({ where: { userId: u.id } });
  }

  const chofer = await prisma.chofer.upsert({
    where: { userId: usuarios.chofer },
    update: { logisticaId: logistica.id, telefono: "11-5555-0101", activo: true },
    create: { userId: usuarios.chofer, logisticaId: logistica.id, telefono: "11-5555-0101" },
  });

  // Estado inicial: sin envíos ni rutas de QA.
  await prisma.envio.deleteMany({ where: { clienteId: cliente.id } });
  await prisma.ruta.deleteMany({ where: { choferId: chofer.id } });

  const hoy = dateKeyAr();
  const manana = addDaysToDateKey(hoy, 1);

  const rutaHoy = await prisma.ruta.create({
    data: {
      choferId: chofer.id,
      fecha: mediodiaAr(hoy),
      estado: "EN_CURSO",
      startedAt: new Date(),
    },
  });
  const rutaManana = await prisma.ruta.create({
    data: { choferId: chofer.id, fecha: mediodiaAr(manana), estado: "PLANIFICADA" },
  });

  const base = { clienteId: cliente.id, email: null as string | null };
  const envios = [
    // Igual a la fila 1 de la plantilla de tiendas → duplicado al importarla.
    { codigo: "QAMEJ001", destinatario: "Ana Lopez", telefono: "11-5555-1001", direccion: "Av. Santa Fe 2450 4B, CABA", lat: -34.5958, lng: -58.4023, estado: "PENDIENTE", origen: "PORTAL" },
    // Mismo nº de pedido que la fila 2 de la plantilla → duplicado por pedido.
    { codigo: "QAMEJ002", destinatario: "Pedido Tiendanube", telefono: "11-5555-2002", direccion: "Av. Cabildo 2000, CABA", lat: -34.5616, lng: -58.4563, estado: "PENDIENTE", origen: "TIENDANUBE", externalId: "1002" },
    { codigo: "QAMEJ003", destinatario: "Pedido Mercado Libre", telefono: "11-5555-2003", direccion: "Av. Rivadavia 6000, CABA", lat: -34.6268, lng: -58.4497, estado: "PENDIENTE", origen: "MERCADOLIBRE", externalId: "ML-9001" },
    { codigo: "QAMEJ004", destinatario: "Ruta de mañana 1", telefono: "11-5555-2004", direccion: "Av. Corrientes 5000, CABA", lat: -34.5994, lng: -58.4372, estado: "ASIGNADO", origen: "PORTAL", rutaId: rutaManana.id, orden: 1 },
    { codigo: "QAMEJ005", destinatario: "Ruta de mañana 2", telefono: "11-5555-2005", direccion: "Av. Scalabrini Ortiz 1500, CABA", lat: -34.5898, lng: -58.4251, estado: "ASIGNADO", origen: "PORTAL", rutaId: rutaManana.id, orden: 2 },
    { codigo: "QAMEJ006", destinatario: "En camino hoy", telefono: "11-5555-2006", direccion: "Av. Belgrano 1200, CABA", lat: -34.6133, lng: -58.3842, estado: "EN_CAMINO", origen: "PORTAL", rutaId: rutaHoy.id, orden: 1 },
    { codigo: "QAMEJ007", destinatario: "Entregado ayer", telefono: "11-5555-2007", direccion: "Av. de Mayo 800, CABA", lat: -34.6088, lng: -58.3786, estado: "ENTREGADO", origen: "PORTAL" },
  ] as const;

  for (const e of envios) {
    await prisma.envio.create({ data: { ...base, ...e } });
  }

  console.log(`QA listo: logística ${SLUG}, ${envios.length} envíos, rutas ${hoy} y ${manana}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
