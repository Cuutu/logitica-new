"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCopiar } from "@/components/acceso/use-copiar";
import { whatsappShareHref } from "@/components/acceso/whatsapp-link";
import { AR_TZ } from "@/lib/timezone-ar";
import { cn } from "@/lib/utils";

export type LinkCambioPassword = { url: string; expiresAt: string };

export function fmtVenceLink(iso: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

/** Texto de WhatsApp con el link para elegir contraseña nueva. */
export function mensajeLinkCambioPassword(input: {
  nombre: string;
  url: string;
  usuario?: string;
}) {
  const usuario = input.usuario ? ` Tu usuario es: ${input.usuario}.` : "";
  return `Hola ${input.nombre}! Entrá a este link para elegir una contraseña nueva de tukit.app (vence en 24 h, sirve una sola vez): ${input.url}${usuario}`;
}

/** Link ya generado: copiar, mandar por WhatsApp y vencimiento. */
export function LinkCambioPasswordGenerado({
  link,
  telefono,
  mensaje,
  destinatario,
}: {
  link: LinkCambioPassword;
  telefono: string | null | undefined;
  mensaje: string;
  /** "al chofer", "a la tienda"… para el aviso de seguridad. */
  destinatario: string;
}) {
  const { copiado, copiar } = useCopiar();

  return (
    <div className="space-y-2">
      <Input
        readOnly
        value={link.url}
        aria-label="Link para cambiar la contraseña"
        className="h-10 font-mono text-xs"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => copiar(link.url)}
        >
          {copiado ? (
            <Check className="mr-1 size-3.5" />
          ) : (
            <Copy className="mr-1 size-3.5" />
          )}
          Copiar
        </Button>
        <a
          href={whatsappShareHref(telefono, mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
        >
          <MessageCircle className="mr-1 size-3.5" />
          Enviar por WhatsApp
        </a>
      </div>
      <p className="text-xs text-muted-foreground">
        Vence el {fmtVenceLink(link.expiresAt)}. Mandáselo solo {destinatario}:
        con este link cualquiera puede cambiar su contraseña.
      </p>
    </div>
  );
}
