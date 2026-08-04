import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/tenant";
import { getLiquidacionPlatformDetail } from "@/lib/superadmin/liquidaciones-query";
import { formatDateTimeAr } from "@/lib/timezone-ar";

function csvEscape(value: string) {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await requireSuperAdmin();
  const { id } = await ctx.params;
  const liquidacion = await getLiquidacionPlatformDetail(id);
  if (!liquidacion) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const header = [
    "envioId",
    "codigo",
    "destinatario",
    "entregadoAt",
    "importe",
    "precioUnitario",
  ];
  const lines = [
    header.join(","),
    ...liquidacion.items.map((it) =>
      [
        it.envioId,
        csvEscape(it.envio.codigo),
        csvEscape(it.envio.destinatario),
        csvEscape(formatDateTimeAr(it.entregadoAt)),
        Number(it.importe).toFixed(2),
        Number(it.precioUnitario).toFixed(2),
      ].join(","),
    ),
  ];

  // UTF-8 BOM para Excel (tildes / ñ)
  const body = `\uFEFF${lines.join("\r\n")}\r\n`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="liquidacion-platform-${id.slice(0, 8)}.csv"`,
    },
  });
}
