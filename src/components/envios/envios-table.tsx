"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EstadoBadge } from "@/components/envios/estado-badge";
import {
  AsignarChoferEnvioDialog,
  type AsignarChoferEnvioTarget,
} from "@/components/envios/asignar-chofer-envio-dialog";
import { useAdminPanel } from "@/components/admin/admin-panel-context";
import { envioBarrioLabel, envioCalleLabel } from "@/lib/envio/barrio";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type EnvioRow = {
  id: string;
  destinatario: string;
  direccion: string;
  barrio: string | null;
  localidad: string | null;
  estado: EstadoEnvio;
  createdAt: Date;
  cliente: { nombre: string };
  zona: { nombre: string } | null;
  ruta: {
    choferId: string;
    chofer: { user: { nombre: string } };
  } | null;
};

type ChoferOption = { id: string; nombre: string };

const ASIGNABLE: EstadoEnvio[] = ["PENDIENTE", "REPROGRAMADO", "ASIGNADO"];

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function envioLabels(envio: EnvioRow) {
  return {
    barrio: envioBarrioLabel(envio.direccion, envio.zona?.nombre, envio),
    calle: envioCalleLabel(envio.direccion),
  };
}

function toAsignarTarget(envio: EnvioRow): AsignarChoferEnvioTarget {
  const { barrio, calle } = envioLabels(envio);
  return {
    id: envio.id,
    barrio,
    calle,
    estado: envio.estado,
    choferId: envio.ruta?.choferId ?? null,
  };
}

function estadoBadgeLabel(envio: EnvioRow) {
  if (envio.estado === "ASIGNADO" && envio.ruta?.chofer.user.nombre) {
    return envio.ruta.chofer.user.nombre;
  }
  return undefined;
}

function EstadoAction({
  envio,
  barrio,
  canWrite,
  onAssign,
}: {
  envio: EnvioRow;
  barrio: string;
  canWrite: boolean;
  onAssign: () => void;
}) {
  const asignable = canWrite && ASIGNABLE.includes(envio.estado);
  const badgeLabel = estadoBadgeLabel(envio);

  if (!asignable) {
    return (
      <EstadoBadge
        estado={envio.estado}
        label={badgeLabel}
        className="shrink-0"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onAssign();
      }}
      className="shrink-0 rounded-full transition-opacity hover:opacity-80 active:scale-[0.98]"
      aria-label={
        badgeLabel
          ? `Cambiar chofer (${badgeLabel})`
          : `Asignar chofer (${barrio})`
      }
    >
      <EstadoBadge estado={envio.estado} label={badgeLabel} />
    </button>
  );
}

function EnvioDestino({
  envio,
  barrio,
  calle,
  className,
}: {
  envio: EnvioRow;
  barrio: string;
  calle: string;
  className?: string;
}) {
  return (
    <Link
      href={`/admin/envios/${envio.id}`}
      className={cn("block min-w-0 pr-2 hover:opacity-90", className)}
    >
      <p className="truncate font-medium leading-snug">{barrio}</p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{calle}</p>
    </Link>
  );
}

export function EnviosTable({
  envios,
  choferes,
}: {
  envios: EnvioRow[];
  choferes: ChoferOption[];
}) {
  const { canWrite } = useAdminPanel();
  const [asignarTarget, setAsignarTarget] =
    useState<AsignarChoferEnvioTarget | null>(null);
  const [asignarOpen, setAsignarOpen] = useState(false);

  function openAsignar(envio: EnvioRow) {
    if (!canWrite || !ASIGNABLE.includes(envio.estado)) return;
    setAsignarTarget(toAsignarTarget(envio));
    setAsignarOpen(true);
  }

  if (envios.length === 0) {
    return (
      <div className="surface-muted flex flex-col items-center justify-center p-12 text-center">
        <p className="font-medium text-muted-foreground">No hay envíos</p>
        <p className="mt-1 text-sm text-muted-foreground/80">
          Probá otros filtros o cargá uno nuevo
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="surface-card divide-y overflow-hidden md:hidden">
        {envios.map((envio) => {
          const { barrio, calle } = envioLabels(envio);
          return (
            <li key={envio.id}>
              <div className="flex items-start gap-2 px-3 py-3">
                <div className="min-w-0 flex-1">
                  <EnvioDestino
                    envio={envio}
                    barrio={barrio}
                    calle={calle}
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1 pt-0.5">
                  <EstadoAction
                    envio={envio}
                    barrio={barrio}
                    canWrite={canWrite}
                    onAssign={() => openAsignar(envio)}
                  />
                  <Link
                    href={`/admin/envios/${envio.id}`}
                    className="inline-flex p-1 text-muted-foreground hover:text-primary"
                    aria-label="Ver detalle"
                  >
                    <ChevronRight className="size-4" />
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="surface-card hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="font-semibold">Destinatario</TableHead>
              <TableHead className="font-semibold">Cliente</TableHead>
              <TableHead className="font-semibold">Estado</TableHead>
              <TableHead className="font-semibold">Carga</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {envios.map((envio, i) => {
              const { barrio, calle } = envioLabels(envio);

              return (
                <TableRow
                  key={envio.id}
                  className={cn(
                    "interactive",
                    i % 2 === 0 ? "bg-background" : "bg-muted/20",
                  )}
                >
                  <TableCell>
                    <EnvioDestino envio={envio} barrio={barrio} calle={calle} />
                  </TableCell>
                  <TableCell>{envio.cliente.nombre}</TableCell>
                  <TableCell>
                    <EstadoAction
                      envio={envio}
                      barrio={barrio}
                      canWrite={canWrite}
                      onAssign={() => openAsignar(envio)}
                    />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(envio.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/envios/${envio.id}`}
                      className="inline-flex text-muted-foreground hover:text-primary"
                      aria-label="Ver detalle"
                    >
                      <ChevronRight className="size-4" />
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <AsignarChoferEnvioDialog
        envio={asignarTarget}
        choferes={choferes}
        open={asignarOpen}
        onOpenChange={setAsignarOpen}
      />
    </>
  );
}
