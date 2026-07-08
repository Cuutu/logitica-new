import {
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFPage,
  type PDFFont,
} from "pdf-lib";
import {
  LABEL_FORMATS,
  type LabelEnvio,
  type LabelFormatId,
  type LabelOptions,
  DEFAULT_LABEL_OPTIONS,
} from "@/lib/etiquetas/types";
import {
  formatCodigoDisplay,
  formatVentanaLabel,
} from "@/lib/etiquetas/format";

const MM = 2.834645669;
const ACCENT = rgb(0.059, 0.463, 0.431);

function mmToPt(mm: number) {
  return mm * MM;
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Uint8Array.from(Buffer.from(base64, "base64"));
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      line = test;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function drawLabelOnPage(
  page: PDFPage,
  envio: LabelEnvio,
  x: number,
  y: number,
  widthPt: number,
  heightPt: number,
  fonts: { bold: PDFFont; regular: PDFFont },
  options: Required<LabelOptions>,
) {
  const pad = mmToPt(3.5);
  const innerW = widthPt - pad * 2;
  const ref = formatCodigoDisplay(envio.codigo);

  page.drawRectangle({
    x,
    y,
    width: widthPt,
    height: heightPt,
    borderColor: rgb(0.8, 0.84, 0.88),
    borderWidth: 0.6,
  });

  page.drawRectangle({
    x,
    y: y + heightPt - mmToPt(1.2),
    width: widthPt,
    height: mmToPt(1.2),
    color: ACCENT,
  });

  let cursorY = y + heightPt - pad - mmToPt(1.2);

  page.drawText("REPARTO", {
    x: x + pad,
    y: cursorY - 10,
    size: 10,
    font: fonts.bold,
    color: ACCENT,
  });

  const qrSize = mmToPt(18);
  const qrBytes = dataUrlToBytes(envio.qrDataUrl);
  const qrImg = await page.doc.embedPng(qrBytes);
  page.drawImage(qrImg, {
    x: x + widthPt - pad - qrSize,
    y: cursorY - qrSize + mmToPt(2),
    width: qrSize,
    height: qrSize,
  });

  if (options.showOrden && envio.orden != null) {
    const badge = `Parada ${envio.orden}`;
    page.drawText(badge, {
      x: x + pad + mmToPt(22),
      y: cursorY - 9,
      size: 8,
      font: fonts.bold,
      color: rgb(0.059, 0.463, 0.431),
    });
  }

  cursorY -= mmToPt(10);
  page.drawLine({
    start: { x: x + pad, y: cursorY },
    end: { x: x + widthPt - pad, y: cursorY },
    thickness: 0.4,
    color: rgb(0.89, 0.91, 0.94),
  });
  cursorY -= mmToPt(3);

  if (options.showCliente) {
    page.drawText(envio.clienteNombre.toUpperCase(), {
      x: x + pad,
      y: cursorY - 7,
      size: 7,
      font: fonts.bold,
      color: rgb(0.39, 0.45, 0.52),
    });
    cursorY -= mmToPt(5);
  }

  const nameLines = wrapText(
    envio.destinatario.toUpperCase(),
    fonts.bold,
    13,
    innerW,
  );
  for (const line of nameLines.slice(0, 2)) {
    page.drawText(line, {
      x: x + pad,
      y: cursorY - 13,
      size: 13,
      font: fonts.bold,
      color: rgb(0.06, 0.09, 0.16),
    });
    cursorY -= mmToPt(6);
  }

  const addrLines = wrapText(envio.direccion, fonts.bold, 9.5, innerW);
  for (const line of addrLines.slice(0, 3)) {
    page.drawText(line, {
      x: x + pad,
      y: cursorY - 9.5,
      size: 9.5,
      font: fonts.bold,
      color: rgb(0.12, 0.16, 0.23),
    });
    cursorY -= mmToPt(4.5);
  }

  if (envio.telefono) {
    page.drawText(`Tel  ${envio.telefono}`, {
      x: x + pad,
      y: cursorY - 8,
      size: 8,
      font: fonts.bold,
      color: rgb(0.2, 0.25, 0.33),
    });
    cursorY -= mmToPt(5);
  }

  if (options.showChofer && envio.choferNombre) {
    page.drawText(envio.choferNombre, {
      x: x + pad,
      y: cursorY - 7,
      size: 7,
      font: fonts.regular,
      color: rgb(0.39, 0.45, 0.52),
    });
    cursorY -= mmToPt(4);
  }

  if (options.showVentana) {
    const ventana = formatVentanaLabel(envio.ventanaDesde, envio.ventanaHasta);
    if (ventana) {
      page.drawText(ventana, {
        x: x + pad,
        y: cursorY - 7,
        size: 7,
        font: fonts.regular,
        color: rgb(0.39, 0.45, 0.52),
      });
      cursorY -= mmToPt(4);
    }
  }

  if (options.showNotas && envio.notasEntrega) {
    const noteLines = wrapText(envio.notasEntrega, fonts.regular, 7, innerW);
    for (const line of noteLines.slice(0, 2)) {
      page.drawText(line, {
        x: x + pad + mmToPt(2),
        y: cursorY - 7,
        size: 7,
        font: fonts.regular,
        color: rgb(0.57, 0.25, 0.06),
      });
      cursorY -= mmToPt(3.5);
    }
  }

  const footerY = y + pad + mmToPt(14);
  page.drawLine({
    start: { x: x + pad, y: footerY + mmToPt(12) },
    end: { x: x + widthPt - pad, y: footerY + mmToPt(12) },
    thickness: 0.3,
    color: rgb(0.89, 0.91, 0.94),
    dashArray: [2, 2],
  });

  const barcodeBytes = dataUrlToBytes(envio.barcodeDataUrl);
  const barcodeImg = await page.doc.embedPng(barcodeBytes);
  const barcodeW = innerW * 0.92;
  const barcodeH = (barcodeImg.height / barcodeImg.width) * barcodeW;

  page.drawImage(barcodeImg, {
    x: x + (widthPt - barcodeW) / 2,
    y: footerY - barcodeH + mmToPt(10),
    width: barcodeW,
    height: barcodeH,
  });

  const refLine = `Ref. ${ref}  ·  escaneá para entregar`;
  const refW = fonts.regular.widthOfTextAtSize(refLine, 6.5);
  page.drawText(refLine, {
    x: x + (widthPt - refW) / 2,
    y: footerY - barcodeH + mmToPt(2),
    size: 6.5,
    font: fonts.regular,
    color: rgb(0.39, 0.45, 0.52),
  });
}

export async function generateLabelsPdf(
  envios: LabelEnvio[],
  formatId: LabelFormatId,
  options: LabelOptions = {},
): Promise<Uint8Array> {
  const opts = { ...DEFAULT_LABEL_OPTIONS, ...options };
  const format = LABEL_FORMATS[formatId];
  const doc = await PDFDocument.create();
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);

  const labelW = mmToPt(format.widthMm);
  const labelH = mmToPt(format.heightMm);

  if (format.perPage === 1) {
    for (const envio of envios) {
      const page = doc.addPage([labelW, labelH]);
      await drawLabelOnPage(
        page,
        envio,
        0,
        0,
        labelW,
        labelH,
        { bold, regular },
        opts,
      );
    }
  } else {
    const a4W = mmToPt(210);
    const a4H = mmToPt(297);
    const cols = format.cols ?? 2;
    const rows = format.rows ?? 5;
    const marginX = mmToPt(5);
    const marginY = mmToPt(8);
    const gapX = (a4W - marginX * 2 - labelW * cols) / Math.max(cols - 1, 1);
    const gapY = (a4H - marginY * 2 - labelH * rows) / Math.max(rows - 1, 1);

    let idx = 0;
    while (idx < envios.length) {
      const page = doc.addPage([a4W, a4H]);
      for (let row = 0; row < rows && idx < envios.length; row++) {
        for (let col = 0; col < cols && idx < envios.length; col++) {
          const px = marginX + col * (labelW + gapX);
          const py = a4H - marginY - labelH - row * (labelH + gapY);
          await drawLabelOnPage(
            page,
            envios[idx],
            px,
            py,
            labelW,
            labelH,
            { bold, regular },
            opts,
          );
          idx++;
        }
      }
    }
  }

  return doc.save();
}
