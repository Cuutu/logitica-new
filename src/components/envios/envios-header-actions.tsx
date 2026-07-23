"use client";

import { NuevoEnvioMethodDialog } from "@/components/envios/nuevo-envio-method-dialog";
import type { ZonaOption } from "@/components/envios/zona-select-field";

type Cliente = { id: string; nombre: string };

export function EnviosHeaderActions({
  clientes,
  zonas = [],
  triggerClassName,
}: {
  clientes: Cliente[];
  zonas?: ZonaOption[];
  triggerClassName?: string;
}) {
  return (
    <NuevoEnvioMethodDialog
      clientes={clientes}
      zonas={zonas}
      triggerClassName={triggerClassName}
    />
  );
}
