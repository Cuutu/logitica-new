"use client";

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
import { EnvioNumeroBadge } from "@/components/cliente/envio-codigo-actions";
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ChevronRight } from "lucide-react";
import { AR_TZ } from "@/lib/timezone-ar";

type EnvioRow = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  createdAt: Date;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function ClienteEnviosTable({ envios }: { envios: EnvioRow[] }) {
  if (envios.length === 0) {
    return (
      <div className="surface-muted rounded-xl p-10 text-center text-sm text-muted-foreground">
        No hay envíos con estos filtros
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-2 md:hidden">
        {envios.map((envio) => (
          <li key={envio.id}>
            <Link
              href={`/cliente/envios/${envio.id}`}
              className="surface-card flex items-center justify-between gap-3 p-4 transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <EnvioNumeroBadge codigo={envio.codigo} stopPropagation />
                  <EstadoBadge estado={envio.estado} />
                </div>
                <p className="truncate font-medium">{envio.destinatario}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {envio.direccion}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatDate(envio.createdAt)}
                </p>
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>

      <div className="surface-card hidden overflow-hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Nº envío</TableHead>
              <TableHead>Destinatario</TableHead>
              <TableHead className="hidden md:table-cell">Dirección</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden sm:table-cell">Fecha</TableHead>
              <TableHead className="w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {envios.map((envio) => (
              <TableRow key={envio.id}>
                <TableCell>
                  <EnvioNumeroBadge codigo={envio.codigo} />
                </TableCell>
                <TableCell className="font-medium">{envio.destinatario}</TableCell>
                <TableCell className="hidden max-w-[200px] truncate md:table-cell">
                  {envio.direccion}
                </TableCell>
                <TableCell>
                  <EstadoBadge estado={envio.estado} />
                </TableCell>
                <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                  {formatDate(envio.createdAt)}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/cliente/envios/${envio.id}`}
                    className="inline-flex text-muted-foreground hover:text-foreground"
                    aria-label={`Ver ${envio.destinatario}`}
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
