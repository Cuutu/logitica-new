import { prisma } from "@/lib/prisma";

export async function getHistorialChofer(choferId: string) {
  const rutas = await prisma.ruta.findMany({
    where: { choferId },
    include: {
      envios: { select: { estado: true } },
    },
    orderBy: { fecha: "desc" },
    take: 30,
  });

  const totalEntregas = rutas.reduce(
    (acc, r) => acc + r.envios.filter((e) => e.estado === "ENTREGADO").length,
    0,
  );
  const totalParadas = rutas.reduce((acc, r) => acc + r.envios.length, 0);

  return {
    rutas,
    stats: {
      totalRutas: rutas.length,
      totalEntregas,
      tasa: totalParadas ? Math.round((totalEntregas / totalParadas) * 100) : 0,
    },
  };
}
