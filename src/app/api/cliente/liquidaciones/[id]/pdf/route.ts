import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildLiquidacionClientePdf } from "@/lib/liquidaciones/cliente-pdf";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.clienteId || session.user.rol !== "CLIENTE") {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await params;

  const liquidacion = await prisma.liquidacionCliente.findFirst({
    where: {
      id,
      clienteId: session.user.clienteId,
      estado: { not: "BORRADOR" },
    },
    include: {
      cliente: { select: { nombre: true } },
      lineas: { select: { zonaNombre: true, monto: true } },
    },
  });

  if (!liquidacion) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const porZonaMap = new Map<string, { cantidad: number; subtotal: number }>();
  for (const l of liquidacion.lineas) {
    const cur = porZonaMap.get(l.zonaNombre) ?? { cantidad: 0, subtotal: 0 };
    cur.cantidad += 1;
    cur.subtotal += Number(l.monto);
    porZonaMap.set(l.zonaNombre, cur);
  }

  const pdf = await buildLiquidacionClientePdf({
    id: liquidacion.id,
    clienteNombre: liquidacion.cliente.nombre,
    periodoDesde: liquidacion.periodoDesde,
    periodoHasta: liquidacion.periodoHasta,
    estado: liquidacion.estado,
    entregas: liquidacion.entregas,
    fallidos: liquidacion.fallidos,
    tarifaUnit: Number(liquidacion.tarifaUnit),
    total: Number(liquidacion.total),
    notas: liquidacion.notas,
    cerradaAt: liquidacion.cerradaAt,
    pagadaAt: liquidacion.pagadaAt,
    porZona: [...porZonaMap.entries()].map(([zonaNombre, v]) => ({
      zonaNombre,
      cantidad: v.cantidad,
      subtotal: v.subtotal,
    })),
  });

  const filename = `liquidacion-${liquidacion.id.slice(0, 8)}.pdf`;

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
