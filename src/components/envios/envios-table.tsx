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
import type { EstadoEnvio } from "@/generated/prisma/client";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type EnvioRow = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  estado: EstadoEnvio;
  createdAt: Date;
  cliente: { nombre: string };
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function EnviosTable({ envios }: { envios: EnvioRow[] }) {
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
    <div className="surface-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="font-semibold">Código</TableHead>
            <TableHead className="font-semibold">Destinatario</TableHead>
            <TableHead className="hidden font-semibold md:table-cell">
              Cliente
            </TableHead>
            <TableHead className="hidden font-semibold lg:table-cell">
              Dirección
            </TableHead>
            <TableHead className="font-semibold">Estado</TableHead>
            <TableHead className="hidden font-semibold sm:table-cell">
              Carga
            </TableHead>
            <TableHead className="w-8" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {envios.map((envio, i) => (
            <TableRow
              key={envio.id}
              className={cn(
                "interactive",
                i % 2 === 0 ? "bg-background" : "bg-muted/20",
              )}
            >
              <TableCell>
                <Link
                  href={`/admin/envios/${envio.id}`}
                  className="font-mono text-sm font-medium text-primary hover:underline"
                >
                  {envio.codigo.slice(0, 8)}
                </Link>
              </TableCell>
              <TableCell>
                <div>
                  <p className="font-medium">{envio.destinatario}</p>
                  {envio.telefono && (
                    <p className="text-xs text-muted-foreground">
                      {envio.telefono}
                    </p>
                  )}
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {envio.cliente.nombre}
              </TableCell>
              <TableCell className="hidden max-w-[240px] truncate lg:table-cell">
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
                  href={`/admin/envios/${envio.id}`}
                  className="inline-flex text-muted-foreground hover:text-primary"
                >
                  <ChevronRight className="size-4" />
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
