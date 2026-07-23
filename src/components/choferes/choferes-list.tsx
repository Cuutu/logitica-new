"use client";

import Link from "next/link";
import { ChevronRight, Phone } from "lucide-react";
import { ChoferActivoCell } from "@/components/choferes/chofer-activo-cell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type ChoferListItem = {
  id: string;
  telefono: string;
  activo: boolean;
  user: { nombre: string; email: string };
  rutasCount: number;
};

export function ChoferesList({ choferes }: { choferes: ChoferListItem[] }) {
  if (choferes.length === 0) {
    return (
      <div className="surface-muted flex flex-col items-center justify-center p-10 text-center">
        <p className="font-medium text-muted-foreground">Sin choferes</p>
        <p className="mt-1 text-sm text-muted-foreground/80">
          Creá el primero para asignar rutas
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-2 md:hidden">
        {choferes.map((c) => (
          <li key={c.id}>
            <div className="surface-card flex items-start gap-3 p-3.5">
              <Link
                href={`/admin/choferes/${c.id}`}
                className="min-w-0 flex-1 space-y-1"
                prefetch={false}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-medium">{c.user.nombre}</span>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {c.user.email}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="size-3" aria-hidden />
                    {c.telefono}
                  </span>
                  <span className="tabular-nums">{c.rutasCount} rutas</span>
                </div>
              </Link>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <ChoferActivoCell choferId={c.id} activo={c.activo} compact />
                <Link
                  href={`/admin/choferes/${c.id}`}
                  className="inline-flex p-1 text-muted-foreground hover:text-primary"
                  aria-label={`Ver ${c.user.nombre}`}
                  prefetch={false}
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <div className="surface-card hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="font-semibold">Nombre</TableHead>
              <TableHead className="font-semibold">Email</TableHead>
              <TableHead className="font-semibold">Teléfono</TableHead>
              <TableHead className="font-semibold">Rutas</TableHead>
              <TableHead className="font-semibold">Estado</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {choferes.map((c, i) => (
              <TableRow
                key={c.id}
                className={cn(
                  "interactive",
                  i % 2 === 0 ? "bg-background" : "bg-muted/20",
                )}
              >
                <TableCell className="font-medium">
                  <Link
                    href={`/admin/choferes/${c.id}`}
                    className="hover:underline"
                    prefetch={false}
                  >
                    {c.user.nombre}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {c.user.email}
                </TableCell>
                <TableCell>{c.telefono}</TableCell>
                <TableCell className="tabular-nums">{c.rutasCount}</TableCell>
                <TableCell>
                  <ChoferActivoCell choferId={c.id} activo={c.activo} />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/admin/choferes/${c.id}`}
                    className="inline-flex p-1 text-muted-foreground hover:text-primary"
                    aria-label="Ver detalle"
                    prefetch={false}
                  >
                    <ChevronRight className="size-4" />
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
