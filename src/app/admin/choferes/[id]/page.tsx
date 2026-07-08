import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { choferWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type PageProps = { params: Promise<{ id: string }> };

export default async function ChoferDetailPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  const chofer = await prisma.chofer.findFirst({
    where: { id, ...choferWhereLogistica(logisticaId) },
    include: {
      user: true,
      rutas: {
        include: { envios: { select: { estado: true } } },
        orderBy: { fecha: "desc" },
        take: 20,
      },
    },
  });

  if (!chofer) notFound();

  const totalParadas = chofer.rutas.reduce((a, r) => a + r.envios.length, 0);
  const totalEntregas = chofer.rutas.reduce(
    (a, r) => a + r.envios.filter((e) => e.estado === "ENTREGADO").length,
    0,
  );
  const tasa = totalParadas ? Math.round((totalEntregas / totalParadas) * 100) : 0;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/choferes"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
      >
        ← Volver
      </Link>

      <PageHeader
        title={chofer.user.nombre}
        description={`${chofer.user.email} · ${chofer.telefono}`}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Rutas</p>
          <p className="text-2xl font-bold">{chofer.rutas.length}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Entregas</p>
          <p className="text-2xl font-bold text-green-600">{totalEntregas}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-xs uppercase text-muted-foreground">Tasa éxito</p>
          <p className="text-2xl font-bold">{tasa}%</p>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Paradas</TableHead>
              <TableHead>Entregados</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {chofer.rutas.map((ruta) => {
              const ok = ruta.envios.filter((e) => e.estado === "ENTREGADO").length;
              return (
                <TableRow key={ruta.id}>
                  <TableCell>
                    {new Intl.DateTimeFormat("es-AR").format(ruta.fecha)}
                  </TableCell>
                  <TableCell>{ruta.envios.length}</TableCell>
                  <TableCell>{ok}</TableCell>
                  <TableCell>
                    {ruta.estado === "EN_CURSO" ? "En curso" : "Finalizada"}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/rutas/${ruta.id}`}
                      className="text-sm text-primary hover:underline"
                    >
                      Ver
                    </Link>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
