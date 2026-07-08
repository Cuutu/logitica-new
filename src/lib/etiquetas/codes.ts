import bwipjs from "bwip-js";
import QRCode from "qrcode";

export async function generateBarcodeDataUrl(text: string): Promise<string> {
  const png = await bwipjs.toBuffer({
    bcid: "code128",
    text,
    scale: 3,
    height: 14,
    includetext: false,
  });
  return `data:image/png;base64,${png.toString("base64")}`;
}

export async function generateQrDataUrl(url: string, size = 128): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: size,
    errorCorrectionLevel: "M",
  });
}
