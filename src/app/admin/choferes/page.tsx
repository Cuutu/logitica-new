import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { choferWhereLogistica } from "@/lib/tenant";
import { NuevoChoferSheet } from "@/components/choferes/nuevo-chofer-sheet";
import { PageHeader } from "@/components/admin/page-header";
import { ChoferActivoCell } from "@/components/choferes/chofer-activo-cell";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminChoferesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const choferes = await prisma.chofer.findMany({
    where: choferWhereLogistica(logisticaId),
    include: {
      user: { select: { nombre: true, email: true } },
      _count: { select: { rutas: true } },
    },
    orderBy: { user: { nombre: "asc" } },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Choferes" description={`${choferes.length} registrados`}>
        <AdminWriteOnly>
          <NuevoChoferSheet />
        </AdminWriteOnly>
      </PageHeader>

      <div className="surface-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Rutas</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {choferes.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">
                  <Link href={`/admin/choferes/${c.id}`} className="hover:underline">
                    {c.user.nombre}
                  </Link>
                </TableCell>
                <TableCell>{c.user.email}</TableCell>
                <TableCell>{c.telefono}</TableCell>
                <TableCell>{c._count.rutas}</TableCell>
                <TableCell>
                  <ChoferActivoCell choferId={c.id} activo={c.activo} />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/admin/choferes/${c.id}`}
                    className="text-sm text-primary hover:underline"
                  >
                    Historial
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
