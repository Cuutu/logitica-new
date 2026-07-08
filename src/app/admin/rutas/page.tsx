import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { getRutasAtrasadas } from "@/lib/rutas/atrasadas";
import {
  choferWhereLogistica,
  envioWhereLogistica,
  rutaWhereLogistica,
} from "@/lib/tenant";
import { CrearRutaForm } from "@/components/rutas/crear-ruta-form";
import { PageHeader } from "@/components/admin/page-header";
import { RutasAtrasadasAlert } from "@/components/admin/rutas-atrasadas-alert";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { OptimizarRutaButton } from "@/components/rutas/optimizar-ruta-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminRutasPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const [rutas, enviosPendientes, choferes, rutasAtrasadas] = await Promise.all([
    prisma.ruta.findMany({
      where: rutaWhereLogistica(logisticaId),
      include: {
        chofer: { include: { user: { select: { nombre: true } } } },
        envios: { select: { id: true, estado: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.envio.findMany({
      where: { estado: "PENDIENTE", rutaId: null, ...envioWhereLogistica(logisticaId) },
      include: { cliente: { select: { nombre: true } } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.chofer.findMany({
      where: { activo: true, ...choferWhereLogistica(logisticaId) },
      include: { user: { select: { nombre: true } } },
    }),
    getRutasAtrasadas(logisticaId, 10),
  ]);

  const atrasadasIds = new Set(rutasAtrasadas.map((r) => r.id));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Rutas"
        description="Creá rutas y optimizá el orden de paradas por distancia"
      />

      {rutasAtrasadas.length > 0 && (
        <RutasAtrasadasAlert rutas={rutasAtrasadas} />
      )}

      <section className="surface-card space-y-4 p-5">
        <h2 className="text-lg font-semibold">Nueva ruta</h2>
        <CrearRutaForm envios={enviosPendientes} choferes={choferes} />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">Rutas recientes</h2>
        <div className="surface-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chofer</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Paradas</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Alerta</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rutas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    Sin rutas todavía
                  </TableCell>
                </TableRow>
              ) : (
                rutas.map((ruta) => {
                  const entregados = ruta.envios.filter((e) => e.estado === "ENTREGADO").length;
                  return (
                    <TableRow key={ruta.id}>
                      <TableCell>{ruta.chofer.user.nombre}</TableCell>
                      <TableCell>
                        {new Intl.DateTimeFormat("es-AR").format(ruta.fecha)}
                      </TableCell>
                      <TableCell>
                        {entregados}/{ruta.envios.length} entregados
                      </TableCell>
                      <TableCell>
                        <Badge variant={ruta.estado === "EN_CURSO" ? "default" : "secondary"}>
                          {ruta.estado === "EN_CURSO" ? "En curso" : "Finalizada"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {atrasadasIds.has(ruta.id) ? (
                          <Badge variant="destructive" className="text-[10px]">
                            Atrasada
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {ruta.estado === "EN_CURSO" && ruta.envios.length >= 2 && (
                            <OptimizarRutaButton rutaId={ruta.id} />
                          )}
                          <Link
                            href={`/admin/rutas/${ruta.id}`}
                            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                          >
                            Ver
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
