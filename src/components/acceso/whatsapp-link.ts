import { choferPhoneHref } from "@/lib/chofer-offline/utils";

/**
 * Link wa.me con mensaje precargado. Con teléfono usa la misma normalización
 * que la app de chofer (549…); sin teléfono abre WhatsApp para elegir contacto.
 */
export function whatsappShareHref(
  telefono: string | null | undefined,
  texto: string,
) {
  const digits = (telefono ?? "").replace(/\D/g, "");
  const base = digits
    ? choferPhoneHref(telefono ?? "", "whatsapp")
    : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(texto)}`;
}
