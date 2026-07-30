/**
 * Previews de los 5 templates finales (+ variantes sin opcionales).
 * Uso: npx tsx scripts/preview-envio-emails.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { clienteMarcaEnvioFallidoEmail } from "@/lib/email/templates/cliente-marca";
import {
  envioEnCaminoEmail,
  envioEntregadoEmail,
  envioFallidoEmail,
  envioRecibidoEmail,
} from "@/lib/email/templates/envio";

const OUT = join(process.cwd(), ".email-previews");
const trackingUrl = "https://tukit.app/seguimiento/MYOUP7QY";
const portalUrl = "https://tukit.app/cliente/envios/demo";

const baseCtx = {
  nombre: "Franco",
  codigo: "MYOUP7QY",
  direccion: "Muñiz 1915, C1250 · CABA",
  trackingUrl,
  ventanaDesde: new Date("2026-07-23T14:00:00"),
  ventanaHasta: new Date("2026-07-23T18:00:00"),
  createdAt: new Date("2026-07-23T10:00:00"),
};

const samples = [
  {
    file: "01-confirmado.html",
    content: envioRecibidoEmail({ ...baseCtx, choferNombre: null }),
  },
  {
    file: "02-en-camino.html",
    content: envioEnCaminoEmail({
      ...baseCtx,
      choferNombre: "Jose",
      enviadoAt: new Date("2026-07-23T16:30:00"),
    }),
  },
  {
    file: "03-entregado.html",
    content: envioEntregadoEmail({
      ...baseCtx,
      choferNombre: "Jose",
      enviadoAt: new Date("2026-07-23T16:30:00"),
      entregadoAt: new Date("2026-07-23T18:45:00"),
    }),
  },
  {
    file: "04-fallido-destinatario.html",
    content: envioFallidoEmail({
      ...baseCtx,
      choferNombre: "Jose",
      fallidoAt: new Date("2026-07-23T17:15:00"),
      motivo: "No había nadie en el domicilio",
    }),
  },
  {
    file: "05-fallido-tienda.html",
    content: clienteMarcaEnvioFallidoEmail({
      clienteNombre: "Tienda Demo",
      destinatario: "Franco García",
      codigo: "MYOUP7QY",
      direccion: "Muñiz 1915, C1250 · CABA",
      portalUrl,
      motivo: "Dirección incorrecta",
      intentoAt: new Date("2026-07-23T17:15:00"),
      choferNombre: "Jose",
    }),
  },
  {
    file: "06-confirmado-sin-opcionales.html",
    content: envioRecibidoEmail({
      nombre: "",
      codigo: "ABC12345",
      direccion: "Calle Falsa 123",
      trackingUrl,
      choferNombre: null,
      ventanaDesde: null,
      ventanaHasta: null,
      createdAt: new Date("2026-07-23T10:00:00"),
    }),
  },
];

mkdirSync(OUT, { recursive: true });

const indexRows: string[] = [];

for (const { file, content } of samples) {
  writeFileSync(join(OUT, file), content.html, "utf8");
  indexRows.push(`<li><a href="${file}">${file}</a> — ${content.subject}</li>`);
}

writeFileSync(
  join(OUT, "index.html"),
  `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Email previews — tukit</title><style>body{font-family:Arial,sans-serif;padding:24px;max-width:720px;margin:0 auto}iframe{width:100%;height:640px;border:1px solid #e5e7eb;border-radius:12px;margin:16px 0}</style></head><body><h1>Previews — 5 templates finales</h1><p>Escritorio: ancho completo. Reducí la ventana para ver móvil.</p><ul>${indexRows.join("")}</ul>${samples.map((s) => `<h2>${s.file}</h2><iframe src="${s.file}" title="${s.file}"></iframe>`).join("")}</body></html>`,
  "utf8",
);

console.log(`Wrote ${samples.length} previews to ${OUT}`);
