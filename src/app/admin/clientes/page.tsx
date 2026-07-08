import { prisma } from "@/lib/prisma";

import { requireAdmin } from "@/lib/session";
import { clienteWhereLogistica } from "@/lib/tenant";

import { ClienteFormSheet } from "@/components/clientes/cliente-form-sheet";

import { PortalAccessSheet } from "@/components/clientes/portal-access-sheet";

import { PageHeader } from "@/components/admin/page-header";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function AdminClientesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;

  const clientes = await prisma.cliente.findMany({
    where: clienteWhereLogistica(logisticaId),
    include: {
      _count: { select: { envios: true, portalUsers: true } },
      portalUsers: { select: { id: true, email: true, nombre: true, activo: true } },
    },
    orderBy: { nombre: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description="Vendedores que contratan el servicio"
      >
        <ClienteFormSheet />
      </PageHeader>

      <div className="surface-card overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Tarifa/entrega</TableHead>
              <TableHead>Envíos</TableHead>
              <TableHead>Portal ({clientes.reduce((a, c) => a + c._count.portalUsers, 0)} usuarios)</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clientes.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.nombre}</TableCell>
                <TableCell>{c.telefono ?? "—"}</TableCell>
                <TableCell>{c.email ?? "—"}</TableCell>
                <TableCell className="tabular-nums">
                  {c.tarifaPorEnvio ? `$${Number(c.tarifaPorEnvio)}` : "$500"}
                </TableCell>
                <TableCell>{c._count.envios}</TableCell>
                <TableCell>
                  <PortalAccessSheet
                    clienteId={c.id}
                    clienteNombre={c.nombre}
                    portalUsers={c.portalUsers}
                  />
                </TableCell>
                <TableCell>
                  <ClienteFormSheet cliente={c} trigger="Editar" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
