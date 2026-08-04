/**
 * Demo: marca progreso parcial en rutas de ChoferDemo02 (~75%) y ChoferDemo03 (~30%).
 * Uso: npx tsx scripts/demo-ruta-progreso.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { normalizeDatabaseUrl } from "../src/lib/db-url";
import { todayRange } from "../src/lib/rutas/chofer-dia";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL!),
  }),
});

const TARGETS: { choferNombre: string; progressPct: number }[] = [
  { choferNombre: "ChoferDemo02", progressPct: 75 },
  { choferNombre: "ChoferDemo03", progressPct: 30 },
];

async function markProgress(choferNombre: string, progressPct: number) {
  const chofer = await prisma.chofer.findFirst({
    where: { user: { nombre: { equals: choferNombre, mode: "insensitive" } } },
    select: { id: true, user: { select: { nombre: true } } },
  });
  if (!chofer) {
    console.log(`✗ No encontré chofer ${choferNombre}`);
    return;
  }

  const ruta = await prisma.ruta.findFirst({
    where: {
      choferId: chofer.id,
      fecha: todayRange(),
      estado: { in: ["EN_CURSO", "PLANIFICADA"] },
    },
    include: {
      envios: {
        orderBy: { orden: "asc" },
        select: { id: true, estado: true, orden: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!ruta || ruta.envios.length === 0) {
    console.log(`✗ ${choferNombre}: sin ruta de hoy con envíos`);
    return;
  }

  const total = ruta.envios.length;
  const wantEntregados = Math.min(
    total - 1, // dejar al menos 1 pendiente → ruta sigue "En curso"
    Math.max(1, Math.round((total * progressPct) / 100)),
  );

  const already = ruta.envios.filter((e) => e.estado === "ENTREGADO").length;
  const need = wantEntregados - already;

  if (need <= 0) {
    console.log(
      `· ${choferNombre}: ya tiene ${already}/${total} (=${Math.round((already / total) * 100)}%)`,
    );
    return;
  }

  const candidates = ruta.envios.filter((e) => e.estado !== "ENTREGADO");
  const toMark = candidates.slice(0, need);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    for (const envio of toMark) {
      await tx.eventoEnvio.create({
        data: {
          envioId: envio.id,
          estado: "ENTREGADO",
          nota: "Demo — entrega simulada",
          dniLast4: "0000",
        },
      });
      await tx.envio.update({
        where: { id: envio.id },
        data: { estado: "ENTREGADO" },
      });
    }

    if (ruta.estado === "PLANIFICADA") {
      await tx.ruta.update({
        where: { id: ruta.id },
        data: { estado: "EN_CURSO", startedAt: now },
      });
    }
  });

  const pct = Math.round((wantEntregados / total) * 100);
  console.log(
    `✓ ${choferNombre}: ${wantEntregados}/${total} entregados (${pct}%) — marcados ${toMark.length} ahora`,
  );
}

async function main() {
  for (const t of TARGETS) {
    await markProgress(t.choferNombre, t.progressPct);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
