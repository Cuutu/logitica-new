import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdminPanelRole } from "@/lib/admin-access";
import { logAudit } from "@/lib/audit";
import { fetchLabelsByIds, fetchLabelsByRutaId } from "@/lib/etiquetas/fetch";
import { generateLabelsPdf } from "@/lib/etiquetas/pdf";
import {
  parseLabelFormat,
  type LabelOptions,
} from "@/lib/etiquetas/types";

export const runtime = "nodejs";

type Body = {
  ids?: string[];
  rutaId?: string;
  formato?: string;
  options?: LabelOptions;
};

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !isAdminPanelRole(session.user.rol) || !session.user.logisticaId) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const logisticaId = session.user.logisticaId;

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const formatId = parseLabelFormat(body.formato);

  let envios;
  if (body.rutaId) {
    envios = await fetchLabelsByRutaId(body.rutaId, logisticaId);
  } else if (body.ids?.length) {
    envios = await fetchLabelsByIds(body.ids, logisticaId);
  } else {
    return NextResponse.json({ error: "Faltan ids o rutaId" }, { status: 400 });
  }

  if (!envios.length) {
    return NextResponse.json({ error: "Sin envíos" }, { status: 404 });
  }

  const pdfBytes = await generateLabelsPdf(envios, formatId, body.options);

  if (session.user.rol === "ADMIN") {
    await logAudit({
      userId: session.user.id,
      accion: "GENERAR_ETIQUETAS_PDF",
      entidad: "Envio",
      detalle: `${envios.length} etiqueta(s) — ${formatId}`,
    });
  }

  const filename = `etiquetas-${formatId}-${new Date().toISOString().slice(0, 10)}.pdf`;

  return new NextResponse(Buffer.from(pdfBytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
