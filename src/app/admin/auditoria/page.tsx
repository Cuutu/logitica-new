import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AuditLogPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const logs = await prisma.auditLog.findMany({
    where: {
      OR: [{ logisticaId }, { user: { logisticaId } }],
    },
    include: { user: { select: { nombre: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditoría"
        description="Últimas 100 acciones registradas en el sistema"
      />

      <div className="surface-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Acción</TableHead>
              <TableHead>Entidad</TableHead>
              <TableHead>Detalle</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  Sin registros todavía
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {new Intl.DateTimeFormat("es-AR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }).format(log.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">{log.user.nombre}</TableCell>
                  <TableCell className="font-medium">{log.accion}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {log.entidad}
                    {log.entidadId && (
                      <span className="ml-1 font-mono text-xs">
                        {log.entidadId.slice(0, 8)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-sm">
                    {log.detalle ?? "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
