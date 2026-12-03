import { NextResponse } from "next/server";
import { buildPlantillaEnviosCsv } from "@/lib/onboarding/kit";

/** Plantilla oficial de importación de envíos (Excel AR: sep=; + BOM UTF-8). */
export async function GET() {
  const csv = buildPlantillaEnviosCsv();
  const filename = "tukit-plantilla-envios.csv";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
    },
  });
}
