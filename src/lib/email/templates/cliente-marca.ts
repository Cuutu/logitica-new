import {
  C,
  detailItem,
  premiumShell,
  primaryButton,
  statusBadge,
} from "@/lib/email/templates/shell";
import { escapeHtml } from "@/lib/email/templates/utils";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";

type MarcaEnvioInput = {
  clienteNombre: string;
  destinatario: string;
  codigo: string;
  direccion: string;
  estado: EstadoEnvio;
  portalUrl: string;
  trackingUrl?: string;
  motivo?: string;
};

function baseBody(input: MarcaEnvioInput, intro: string) {
  return `
    ${statusBadge("Portal cliente", C.primary, C.primaryLight)}
    <h1 style="margin:20px 0 8px;font-family:Inter,sans-serif;font-size:22px;font-weight:700;">${escapeHtml(input.clienteNombre)}</h1>
    <p style="margin:0 0 20px;font-family:Inter,sans-serif;font-size:15px;color:${C.muted};line-height:1.6;">${intro}</p>
    ${detailItem("package", "Destinatario", escapeHtml(input.destinatario))}
    ${detailItem("map-pin", "Dirección", escapeHtml(input.direccion))}
    ${detailItem("hash", "Código", escapeHtml(input.codigo))}
    ${detailItem("activity", "Estado", escapeHtml(ESTADO_ENVIO_LABELS[input.estado]))}
    ${input.motivo ? detailItem("alert", "Motivo", escapeHtml(input.motivo)) : ""}
    ${primaryButton(input.portalUrl, "Ver en portal", "external")}
  `;
}

export function clienteMarcaEnvioCreadoEmail(input: MarcaEnvioInput) {
  const html = premiumShell({
    preheader: `Nuevo envío — ${input.destinatario}`,
    title: "Envío cargado",
    statusLabel: "Nuevo",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    trackingUrl: input.portalUrl,
    bodyHtml: baseBody(
      input,
      `Se registró un envío nuevo para <strong>${escapeHtml(input.destinatario)}</strong>. Queda pendiente de asignación a ruta.`,
    ),
  });
  return {
    subject: `Nuevo envío — ${input.destinatario}`,
    html,
    text: `Nuevo envío ${input.codigo} — ${input.destinatario}\n${input.portalUrl}`,
  };
}

export function clienteMarcaEnvioEnCaminoEmail(input: MarcaEnvioInput) {
  const html = premiumShell({
    preheader: `En camino — ${input.destinatario}`,
    title: "Envío en camino",
    statusLabel: "En camino",
    statusColor: C.amber,
    statusBg: C.amberSoft,
    trackingUrl: input.trackingUrl ?? input.portalUrl,
    bodyHtml: baseBody(
      { ...input, estado: "EN_CAMINO" },
      `El chofer salió a repartir. Podés seguir el envío de <strong>${escapeHtml(input.destinatario)}</strong>.`,
    ),
  });
  return {
    subject: `En camino — ${input.destinatario}`,
    html,
    text: `En camino: ${input.codigo}\n${input.trackingUrl ?? input.portalUrl}`,
  };
}

export function clienteMarcaEnvioEntregadoEmail(input: MarcaEnvioInput) {
  const html = premiumShell({
    preheader: `Entregado — ${input.destinatario}`,
    title: "Entrega confirmada",
    statusLabel: "Entregado",
    statusColor: C.primary,
    statusBg: C.primaryLight,
    trackingUrl: input.portalUrl,
    bodyHtml: baseBody(
      { ...input, estado: "ENTREGADO" },
      `Se confirmó la entrega a <strong>${escapeHtml(input.destinatario)}</strong>.`,
    ),
  });
  return {
    subject: `Entregado — ${input.destinatario}`,
    html,
    text: `Entregado: ${input.codigo} — ${input.destinatario}`,
  };
}

export function clienteMarcaEnvioFallidoEmail(input: MarcaEnvioInput) {
  const html = premiumShell({
    preheader: `Incidencia — ${input.destinatario}`,
    title: "Entrega no realizada",
    statusLabel: "Fallido",
    statusColor: C.red,
    statusBg: C.redSoft,
    trackingUrl: input.portalUrl,
    bodyHtml: baseBody(
      { ...input, estado: "FALLIDO" },
      `No se pudo entregar a <strong>${escapeHtml(input.destinatario)}</strong>. Revisá en el portal.`,
    ),
  });
  return {
    subject: `Incidencia de entrega — ${input.destinatario}`,
    html,
    text: `Fallido: ${input.codigo} — ${input.motivo ?? "Sin motivo"}`,
  };
}
