import { NextResponse } from "next/server";
import { buildPlantillaEnviosTiendaCsv } from "@/lib/onboarding/kit";

/**
 * Plantilla de importación para el portal de la tienda: sin columna cliente
 * (Excel AR: sep=; + BOM UTF-8, igual que la del panel).
 */
export async function GET() {
  const csv = buildPlantillaEnviosTiendaCsv();
  const filename = "tukit-plantilla-envios-tienda.csv";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
    },
  });
}
