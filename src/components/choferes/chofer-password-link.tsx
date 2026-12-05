"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCopiar } from "@/components/acceso/use-copiar";
import { whatsappShareHref } from "@/components/acceso/whatsapp-link";
import { generarLinkCambioPasswordChofer } from "@/app/admin/choferes/actions";
import { cn } from "@/lib/utils";
import { AR_TZ } from "@/lib/timezone-ar";

function fmtVence(iso: string) {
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

export function ChoferPasswordLink({
  choferId,
  nombre,
  telefono,
}: {
  choferId: string;
  nombre: string;
  telefono: string;
}) {
  const [pending, startTransition] = useTransition();
  const [link, setLink] = useState<{ url: string; expiresAt: string } | null>(
    null,
  );
  const { copiado, copiar } = useCopiar();

  function generar() {
    if (
      link &&
      !confirm("¿Generar otro link? El anterior deja de funcionar.")
    ) {
      return;
    }
    startTransition(async () => {
      const result = await generarLinkCambioPasswordChofer(choferId);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setLink({ url: result.url, expiresAt: result.expiresAt });
      toast.success("Link generado");
    });
  }

  const mensaje = link
    ? `Hola ${nombre}! Entrá a este link para elegir una contraseña nueva de tukit.app (vence en 24 h, sirve una sola vez): ${link.url}`
    : "";

  return (
    <section className="surface-card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="size-4 text-muted-foreground" aria-hidden />
            Contraseña del chofer
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Si no puede entrar, generale un link para que elija una contraseña
            nueva. Vence en 24 h y sirve una sola vez.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={link ? "outline" : "default"}
          disabled={pending}
          onClick={generar}
        >
          {pending
            ? "Generando…"
            : link
              ? "Generar otro link"
              : "Generar link para cambiar la contraseña"}
        </Button>
      </div>

      {link ? (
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
            Vence el {fmtVence(link.expiresAt)}. Mandáselo solo al chofer: con
            este link cualquiera puede cambiar su contraseña.
          </p>
        </div>
      ) : null}
    </section>
  );
}
