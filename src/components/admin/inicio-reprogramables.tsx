"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { ReprogramarEnviosDialog } from "@/components/envios/reprogramar-envios-dialog";
import { formatDateTimeAr } from "@/lib/timezone-ar";
import type { EstadoEnvio } from "@/generated/prisma/client";

export type ReprogramableEnvio = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  notasEntrega: string | null;
  updatedAt: Date | string;
  clienteNombre: string;
  choferNombre: string | null;
  /** Chofer de la ruta en la que falló (sugerido para el nuevo intento). */
  choferId?: string | null;
};

type ChoferOption = {
  id: string;
  nombre: string;
};

function formatWhen(d: Date | string) {
  return formatDateTimeAr(new Date(d));
}

export function InicioReprogramables({
  envios,
  choferes,
}: {
  envios: ReprogramableEnvio[];
  choferes: ChoferOption[];
}) {
  if (envios.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <AlertTriangle className="size-3.5" />
        Entregas reprogramables ({envios.length})
      </h2>
      <ul className="space-y-3">
        {envios.map((e) => (
          <li key={e.id} className="surface-card overflow-hidden p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/envios/${e.id}`}
                    className="font-mono text-xs font-medium text-primary hover:underline"
                  >
                    {e.codigo.slice(0, 8)}
                  </Link>
                  <EstadoBadge estado={"FALLIDO" as EstadoEnvio} />
                  <span className="text-xs text-muted-foreground">
                    {formatWhen(e.updatedAt)}
                  </span>
                </div>
                <p className="truncate font-medium">{e.destinatario}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {e.clienteNombre}
                  {e.choferNombre ? ` · Fue: ${e.choferNombre}` : ""}
                  {" · "}
                  {e.direccion}
                </p>
                {e.notasEntrega ? (
                  <p className="line-clamp-2 text-xs text-amber-700 dark:text-amber-400">
                    Motivo: {e.notasEntrega}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-3">
              <ReprogramarSheet envio={e} choferes={choferes} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReprogramarSheet({
  envio,
  choferes,
}: {
  envio: ReprogramableEnvio;
  choferes: ChoferOption[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <AdminWriteOnly>
      <Button
        type="button"
        disabled={choferes.length === 0}
        onClick={() => setOpen(true)}
        className="h-11 w-full font-semibold uppercase tracking-wide"
      >
        <RotateCcw className="size-4" />
        Reprogramar
      </Button>
      <ReprogramarEnviosDialog
        envios={[
          {
            id: envio.id,
            choferAnterior: envio.choferId
              ? { id: envio.choferId, nombre: envio.choferNombre }
              : null,
          },
        ]}
        choferes={choferes}
        open={open}
        onOpenChange={setOpen}
        descripcion={`${envio.destinatario} — elegí chofer y día para el nuevo intento. Por defecto, el chofer que lo tenía.`}
      />
    </AdminWriteOnly>
  );
}
