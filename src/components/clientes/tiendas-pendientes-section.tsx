"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  aceptarTiendaPortal,
  rechazarTiendaPortal,
} from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import type { TiendaPendienteAprobacion } from "@/lib/portal-invitacion";

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function TiendasPendientesSection({
  tiendas,
}: {
  tiendas: TiendaPendienteAprobacion[];
}) {
  if (tiendas.length === 0) return null;

  return (
    <section id="tiendas-pendientes" className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">
          {tiendas.length} tienda{tiendas.length === 1 ? "" : "s"} por aceptar
        </h2>
        <p className="text-xs text-muted-foreground">
          Registro vía link de invitación · aprobá o rechazá el acceso al portal
        </p>
      </div>

      <ul className="space-y-2">
        {tiendas.map((t) => (
          <TiendaPendienteRow key={t.userId} tienda={t} />
        ))}
      </ul>
    </section>
  );
}

function TiendaPendienteRow({
  tienda,
}: {
  tienda: TiendaPendienteAprobacion;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(
    action: "aceptar" | "rechazar",
    fn: () => Promise<{ error?: string }>,
  ) {
    if (
      action === "rechazar" &&
      !confirm(`¿Rechazar acceso de ${tienda.userEmail}?`)
    ) {
      return;
    }

    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        action === "aceptar" ? "Tienda aceptada" : "Solicitud rechazada",
      );
      router.refresh();
    });
  }

  return (
    <li
      id={`tienda-${tienda.clienteId}`}
      className="surface-card flex flex-wrap items-center gap-3 px-4 py-3"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium">{tienda.clienteNombre}</p>
        <p className="text-sm text-muted-foreground">
          {tienda.userNombre} · {tienda.userEmail}
        </p>
        <p className="text-xs text-muted-foreground">
          Registrado {fmtDate(tienda.registradoAt)}
        </p>
      </div>

      <AdminWriteOnly>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={() =>
              run("aceptar", () => aceptarTiendaPortal(tienda.userId))
            }
          >
            <Check className="mr-1 size-3.5" />
            Aceptar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              run("rechazar", () => rechazarTiendaPortal(tienda.userId))
            }
          >
            <X className="mr-1 size-3.5" />
            Rechazar
          </Button>
        </div>
      </AdminWriteOnly>
    </li>
  );
}
