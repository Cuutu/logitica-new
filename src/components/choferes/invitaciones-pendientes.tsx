"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, Check, Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { useCopiar } from "@/components/acceso/use-copiar";
import { whatsappShareHref } from "@/components/acceso/whatsapp-link";
import { anularInvitacionChofer } from "@/app/admin/choferes/actions";
import { cn } from "@/lib/utils";
import { AR_TZ } from "@/lib/timezone-ar";

export type InvitacionPendienteItem = {
  id: string;
  nombre: string;
  telefono: string;
  /** ISO */
  expiresAt: string;
  /** Solo para quien puede gestionar (ADMIN). */
  url: string | null;
};

function fmtVence(iso: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function mensajeInvitacionChofer(input: {
  nombre: string;
  logisticaNombre?: string | null;
  url: string;
}) {
  const quien = input.logisticaNombre?.trim()
    ? ` en ${input.logisticaNombre.trim()}`
    : "";
  return `Hola ${input.nombre}! Te invito a sumarte como chofer${quien} con tukit.app. Creá tu acceso desde este link (vence en 7 días): ${input.url}`;
}

export function InvitacionesPendientes({
  invitaciones,
  logisticaNombre,
}: {
  invitaciones: InvitacionPendienteItem[];
  logisticaNombre?: string | null;
}) {
  if (invitaciones.length === 0) return null;

  return (
    <section className="space-y-3" aria-labelledby="invitaciones-pendientes">
      <div>
        <h2
          id="invitaciones-pendientes"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        >
          Invitaciones pendientes · {invitaciones.length}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Links que todavía no se usaron. Si invitás de nuevo al mismo
          teléfono, el link anterior se anula solo.
        </p>
      </div>
      <ul className="space-y-2">
        {invitaciones.map((inv) => (
          <InvitacionRow
            key={inv.id}
            inv={inv}
            logisticaNombre={logisticaNombre}
          />
        ))}
      </ul>
    </section>
  );
}

function InvitacionRow({
  inv,
  logisticaNombre,
}: {
  inv: InvitacionPendienteItem;
  logisticaNombre?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [anulada, setAnulada] = useState(false);
  const { copiado, copiar } = useCopiar();

  function anular() {
    if (
      !confirm(
        `¿Anular la invitación de ${inv.nombre}? El link deja de funcionar y no se puede deshacer.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await anularInvitacionChofer(inv.id);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setAnulada(true);
      toast.success("Invitación anulada");
      router.refresh();
    });
  }

  if (anulada) return null;

  return (
    <li className="surface-card flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{inv.nombre}</p>
        <p className="text-sm text-muted-foreground">
          {inv.telefono || "Sin teléfono"} · vence {fmtVence(inv.expiresAt)}
        </p>
      </div>

      {inv.url ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => copiar(inv.url!, inv.id)}
          >
            {copiado === inv.id ? (
              <Check className="mr-1 size-3.5" />
            ) : (
              <Copy className="mr-1 size-3.5" />
            )}
            Copiar link
          </Button>
          <a
            href={whatsappShareHref(
              inv.telefono,
              mensajeInvitacionChofer({
                nombre: inv.nombre,
                logisticaNombre,
                url: inv.url,
              }),
            )}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: "sm", variant: "outline" }))}
          >
            <MessageCircle className="mr-1 size-3.5" />
            Enviar por WhatsApp
          </a>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={pending}
            onClick={anular}
          >
            <Ban className="mr-1 size-3.5" />
            {pending ? "Anulando…" : "Anular"}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
