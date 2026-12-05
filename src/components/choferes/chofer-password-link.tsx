"use client";

import { useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  LinkCambioPasswordGenerado,
  mensajeLinkCambioPassword,
  type LinkCambioPassword,
} from "@/components/acceso/link-cambio-password";
import { generarLinkCambioPasswordChofer } from "@/app/admin/choferes/actions";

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
  const [link, setLink] = useState<LinkCambioPassword | null>(null);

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
        <LinkCambioPasswordGenerado
          link={link}
          telefono={telefono}
          mensaje={mensajeLinkCambioPassword({ nombre, url: link.url })}
          destinatario="al chofer"
        />
      ) : null}
    </section>
  );
}
