"use client";

import { useState } from "react";
import { ChevronDown, Mail, Package, Phone } from "lucide-react";
import { ClienteFormSheet } from "@/components/clientes/cliente-form-sheet";
import { ClienteDeleteDialog } from "@/components/clientes/cliente-delete-dialog";
import { ClienteTarifasSheet } from "@/components/clientes/cliente-tarifas-sheet";
import { ClienteLiquidarSheet } from "@/components/clientes/cliente-liquidar-sheet";
import { PortalAccessSheet } from "@/components/clientes/portal-access-sheet";
import { formatMoney } from "@/lib/liquidaciones/format";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { EstadoLiquidacion } from "@/generated/prisma/client";

type PortalUser = {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
  portalPendiente?: boolean;
};

type LiquidacionRow = {
  id: string;
  estado: EstadoLiquidacion;
  total: number;
  periodoDesde: string;
  periodoHasta: string;
  entregas: number;
};

export type ClienteListItem = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  tarifaPorEnvio: number | null;
  tarifas: { zonaId: string; monto: number }[];
  _count: { envios: number; portalUsers: number };
  portalUsers: PortalUser[];
  porCobrar: number;
  liquidaciones: LiquidacionRow[];
};

type Zona = { id: string; nombre: string };

export function ClientesList({
  clientes,
  zonas,
  mapaUrl,
}: {
  clientes: ClienteListItem[];
  zonas: Zona[];
  mapaUrl: string | null;
}) {
  const portalTotal = clientes.reduce((a, c) => a + c._count.portalUsers, 0);

  if (clientes.length === 0) {
    return (
      <div className="surface-card px-4 py-10 text-center text-sm text-muted-foreground">
        Todavía no hay clientes. Creá el primero.
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-3 md:hidden">
        {clientes.map((c) => (
          <ClienteCard
            key={c.id}
            cliente={c}
            zonas={zonas}
            mapaUrl={mapaUrl}
          />
        ))}
      </ul>

      <div className="surface-card hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead>Envíos</TableHead>
              <TableHead>Por cobrar</TableHead>
              <TableHead>Portal ({portalTotal})</TableHead>
              <TableHead className="w-[1%]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {clientes.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.nombre}</TableCell>
                <TableCell>
                  <div className="space-y-0.5 text-sm">
                    <p>{c.telefono ?? "—"}</p>
                    <p className="text-muted-foreground">{c.email ?? "—"}</p>
                  </div>
                </TableCell>
                <TableCell>{c._count.envios}</TableCell>
                <TableCell className="tabular-nums">
                  {c.porCobrar > 0 ? formatMoney(c.porCobrar) : "—"}
                </TableCell>
                <TableCell>
                  <PortalAccessSheet
                    clienteId={c.id}
                    clienteNombre={c.nombre}
                    portalUsers={c.portalUsers}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <ClienteTarifasSheet
                      clienteId={c.id}
                      clienteNombre={c.nombre}
                      tarifaPorEnvio={c.tarifaPorEnvio}
                      tarifas={c.tarifas}
                      zonas={zonas}
                      mapaUrl={mapaUrl}
                    />
                    <ClienteLiquidarSheet
                      clienteId={c.id}
                      clienteNombre={c.nombre}
                      porCobrar={c.porCobrar}
                    />
                    <ClienteFormSheet cliente={c} trigger="Editar" />
                    <ClienteDeleteDialog
                      clienteId={c.id}
                      clienteNombre={c.nombre}
                      enviosCount={c._count.envios}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function ClienteCard({
  cliente: c,
  zonas,
  mapaUrl,
}: {
  cliente: ClienteListItem;
  zonas: Zona[];
  mapaUrl: string | null;
}) {
  const [portalOpen, setPortalOpen] = useState(false);
  const portalN = c._count.portalUsers;

  return (
    <li className="surface-card overflow-hidden">
      <div className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold leading-tight">
              {c.nombre}
            </h3>
            {c.porCobrar > 0 ? (
              <p className="mt-1 text-sm font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                Por cobrar {formatMoney(c.porCobrar)}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ClienteFormSheet cliente={c} trigger="Editar" />
            <ClienteDeleteDialog
              clienteId={c.id}
              clienteNombre={c.nombre}
              enviosCount={c._count.envios}
            />
          </div>
        </div>

        <div className="space-y-1.5 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <Phone className="size-3.5 shrink-0 opacity-70" />
            <span className="truncate">{c.telefono ?? "Sin teléfono"}</span>
          </p>
          <p className="flex items-center gap-2">
            <Mail className="size-3.5 shrink-0 opacity-70" />
            <span className="truncate">{c.email ?? "Sin email"}</span>
          </p>
          <p className="flex items-center gap-2">
            <Package className="size-3.5 shrink-0 opacity-70" />
            <span>
              {c._count.envios} envío{c._count.envios === 1 ? "" : "s"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <ClienteTarifasSheet
            clienteId={c.id}
            clienteNombre={c.nombre}
            tarifaPorEnvio={c.tarifaPorEnvio}
            tarifas={c.tarifas}
            zonas={zonas}
            mapaUrl={mapaUrl}
          />
          <ClienteLiquidarSheet
            clienteId={c.id}
            clienteNombre={c.nombre}
            porCobrar={c.porCobrar}
          />
        </div>
      </div>

      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 border-t px-4 py-3 text-left text-sm transition-colors hover:bg-muted/40 active:bg-muted/50"
        aria-expanded={portalOpen}
        onClick={() => setPortalOpen((v) => !v)}
      >
        <span className="font-medium">
          Acceso portal
          <span className="ml-1.5 font-normal text-muted-foreground">
            {portalN === 0
              ? "sin usuarios"
              : `${portalN} usuario${portalN === 1 ? "" : "s"}`}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            portalOpen && "rotate-180",
          )}
        />
      </button>

      {portalOpen ? (
        <div className="border-t px-4 py-3">
          <PortalAccessSheet
            clienteId={c.id}
            clienteNombre={c.nombre}
            portalUsers={c.portalUsers}
          />
        </div>
      ) : null}
    </li>
  );
}
