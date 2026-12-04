import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { formatMoney } from "@/lib/liquidaciones/format";

export type LiquidacionPdfData = {
  id: string;
  clienteNombre: string;
  periodoDesde: Date;
  periodoHasta: Date;
  estado: string;
  entregas: number;
  fallidos: number;
  tarifaUnit: number;
  total: number;
  notas: string | null;
  cerradaAt: Date | null;
  pagadaAt: Date | null;
  porZona?: { zonaNombre: string; cantidad: number; subtotal: number }[];
};

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

/** Caracteres fuera de Latin-1 que la codificación WinAnsi sí soporta. */
const WIN_ANSI_EXTRA = new Set([..."€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ"]);

/**
 * Las fuentes estándar de pdf-lib (Helvetica) solo codifican WinAnsi y tiran
 * error con cualquier otro carácter (flechas, emojis, etc.).
 */
export function winAnsi(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFC")) {
    const code = ch.codePointAt(0)!;
    if (code === 0x202f) out += " ";
    else if (code <= 0xff || WIN_ANSI_EXTRA.has(ch)) out += ch;
    else out += "?";
  }
  return out;
}

const ESTADO_LABEL: Record<string, string> = {
  BORRADOR: "Borrador",
  CERRADA: "Pendiente de pago",
  PAGADA: "Pagada",
};

export async function buildLiquidacionClientePdf(
  data: LiquidacionPdfData,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const accent = rgb(0.059, 0.463, 0.431);

  let y = 780;

  page.drawText("TUKIT", { x: 50, y, size: 22, font: bold, color: accent });
  y -= 28;
  page.drawText("Liquidación de entregas", { x: 50, y, size: 14, font: bold });
  y -= 36;

  const lines: [string, string][] = [
    ["Cliente", data.clienteNombre],
    ["Período", `${fmtDate(data.periodoDesde)} – ${fmtDate(data.periodoHasta)}`],
    ["Estado", ESTADO_LABEL[data.estado] ?? data.estado],
    ["Entregas exitosas", String(data.entregas)],
    ["Entregas fallidas", String(data.fallidos)],
    ["Tarifa promedio", formatMoney(data.tarifaUnit)],
    ["Total", formatMoney(data.total)],
  ];

  if (data.cerradaAt) {
    lines.push(["Emitida", fmtDate(data.cerradaAt)]);
  }
  if (data.pagadaAt) {
    lines.push(["Pagada", fmtDate(data.pagadaAt)]);
  }

  for (const [label, value] of lines) {
    page.drawText(label, { x: 50, y, size: 10, font: bold, color: rgb(0.35, 0.35, 0.35) });
    page.drawText(winAnsi(value), { x: 220, y, size: 11, font });
    y -= 22;
  }

  if (data.porZona?.length) {
    y -= 8;
    page.drawText("Desglose por cordón", {
      x: 50,
      y,
      size: 11,
      font: bold,
    });
    y -= 18;
    for (const z of data.porZona) {
      page.drawText(
        winAnsi(`${z.zonaNombre}: ${z.cantidad} envíos = ${formatMoney(z.subtotal)}`),
        { x: 50, y, size: 10, font },
      );
      y -= 16;
      if (y < 80) break;
    }
  }

  y -= 10;
  page.drawLine({
    start: { x: 50, y },
    end: { x: 545, y },
    thickness: 0.5,
    color: rgb(0.85, 0.85, 0.85),
  });
  y -= 24;

  page.drawText(`Referencia: ${data.id.slice(0, 12)}`, {
    x: 50,
    y,
    size: 9,
    font,
    color: rgb(0.5, 0.5, 0.5),
  });

  if (data.notas?.trim()) {
    y -= 28;
    page.drawText("Notas", { x: 50, y, size: 10, font: bold });
    y -= 16;
    const nota = winAnsi(data.notas.trim().slice(0, 200));
    page.drawText(nota, { x: 50, y, size: 10, font });
  }

  page.drawText("Documento generado automáticamente — no es factura fiscal.", {
    x: 50,
    y: 40,
    size: 8,
    font,
    color: rgb(0.55, 0.55, 0.55),
  });

  return doc.save();
}
