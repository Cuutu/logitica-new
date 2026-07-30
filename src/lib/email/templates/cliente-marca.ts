import {
  infoSection,
  messageBlock,
  primaryButton,
  transactionalShell,
} from "@/lib/email/templates/transactional-shell";
import { escapeHtml, formatDateCompactAR } from "@/lib/email/templates/utils";
import { formatNumeroEnvio } from "@/lib/etiquetas/format";

export type MarcaEnvioFallidoInput = {
  clienteNombre: string;
  destinatario: string;
  codigo: string;
  direccion: string;
  portalUrl: string;
  motivo?: string;
  intentoAt?: Date | null;
  choferNombre?: string | null;
};

function marcaFallidoBody(input: MarcaEnvioFallidoInput) {
  const destinatario = escapeHtml(input.destinatario);
  const motivo = input.motivo?.trim();
  const chofer = input.choferNombre?.trim() ? escapeHtml(input.choferNombre) : "";
  const fecha = input.intentoAt
    ? escapeHtml(formatDateCompactAR(input.intentoAt))
    : "";
  const direccion = input.direccion?.trim() ? escapeHtml(input.direccion) : "";

  return `
    ${messageBlock({
      variant: "fallido",
      label: "ENTREGA NO REALIZADA",
      title: "No se pudo completar una entrega",
      messageHtml: `El envío de <strong style="color:#111827;font-weight:600;">${destinatario}</strong> necesita revisión.`,
    })}
    ${infoSection([
      { label: "Destinatario", valueHtml: destinatario },
      { label: "Número de envío", valueHtml: `#${escapeHtml(formatNumeroEnvio(input.codigo))}` },
      { label: "Fecha del intento", valueHtml: fecha, hideIfEmpty: true },
      { label: "Repartidor", valueHtml: chofer, hideIfEmpty: true },
      { label: "Motivo", valueHtml: motivo ? escapeHtml(motivo) : "", fullWidth: true, hideIfEmpty: true },
      { label: "Dirección", valueHtml: direccion, fullWidth: true, hideIfEmpty: true },
    ])}
    ${primaryButton(input.portalUrl, "Ver en el portal")}
  `;
}

export function clienteMarcaEnvioFallidoEmail(input: MarcaEnvioFallidoInput) {
  const html = transactionalShell({
    preheader: `Entrega fallida — ${input.destinatario}`,
    title: "Entrega fallida",
    bodyHtml: marcaFallidoBody(input),
  });

  return {
    subject: `Incidencia de entrega — ${input.destinatario}`,
    html,
    text: [
      `Entrega fallida para ${input.destinatario}.`,
      `Número: #${formatNumeroEnvio(input.codigo)}`,
      input.direccion ? `Dirección: ${input.direccion}` : "",
      input.motivo ? `Motivo: ${input.motivo}` : "",
      input.intentoAt ? `Intento: ${formatDateCompactAR(input.intentoAt)}` : "",
      input.choferNombre ? `Repartidor: ${input.choferNombre}` : "",
      input.portalUrl,
    ]
      .filter(Boolean)
      .join("\n"),
  };
}
