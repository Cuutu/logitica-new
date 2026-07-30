import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { clienteWhereLogistica } from "@/lib/tenant";
import { ClienteFormSheet } from "@/components/clientes/cliente-form-sheet";
import { ClientesBrowser } from "@/components/clientes/clientes-list";
import { CordonesConfigPanel } from "@/components/clientes/cordones-config-panel";
import { TiendasPendientesSection } from "@/components/clientes/tiendas-pendientes-section";
import { PageHeader } from "@/components/admin/page-header";
import { getTiendasPendientesAprobacion } from "@/lib/portal-invitacion";

function fmtShort(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
  }).format(d);
}

export default async function AdminClientesPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const clienteScope = clienteWhereLogistica(logisticaId);

  const [clientes, zonas, logistica, liquidaciones, tiendasPendientes] =
    await Promise.all([
    prisma.cliente.findMany({
      where: clienteScope,
      include: {
        _count: { select: { envios: true, portalUsers: true } },
        portalUsers: {
          select: {
            id: true,
            email: true,
            nombre: true,
            activo: true,
            portalPendiente: true,
          },
        },
        tarifasZona: { select: { zonaId: true, monto: true } },
      },
      orderBy: { nombre: "asc" },
    }),
    prisma.zona.findMany({
      where: { logisticaId },
      orderBy: { orden: "asc" },
      select: {
        id: true,
        nombre: true,
        matchKeys: true,
        orden: true,
        activo: true,
      },
    }),
    prisma.logistica.findUnique({
      where: { id: logisticaId },
      select: { cordonesMapaUrl: true },
    }),
    prisma.liquidacionCliente.findMany({
      where: { cliente: clienteScope },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        clienteId: true,
        estado: true,
        total: true,
        entregas: true,
        periodoDesde: true,
        periodoHasta: true,
      },
    }),
    getTiendasPendientesAprobacion(logisticaId),
  ]);

  const zonasActivas = zonas.filter((z) => z.activo);
  const liqByCliente = new Map<string, typeof liquidaciones>();
  for (const l of liquidaciones) {
    const list = liqByCliente.get(l.clienteId) ?? [];
    list.push(l);
    liqByCliente.set(l.clienteId, list);
  }

  const listItems = clientes.map((c) => {
    const liqs = (liqByCliente.get(c.id) ?? []).slice(0, 15);
    const porCobrar = liqs
      .filter((l) => l.estado === "CERRADA")
      .reduce((a, l) => a + Number(l.total), 0);

    return {
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      email: c.email,
      tarifaPorEnvio:
        c.tarifaPorEnvio != null ? Number(c.tarifaPorEnvio) : null,
      tarifas: c.tarifasZona.map((t) => ({
        zonaId: t.zonaId,
        monto: Number(t.monto),
      })),
      _count: c._count,
      portalUsers: c.portalUsers,
      porCobrar,
      liquidaciones: liqs.map((l) => ({
        id: l.id,
        estado: l.estado,
        total: Number(l.total),
        entregas: l.entregas,
        periodoDesde: fmtShort(l.periodoDesde),
        periodoHasta: fmtShort(l.periodoHasta),
      })),
    };
  });

  return (
    <div className="min-w-0 space-y-4 overflow-x-hidden md:space-y-6">
      <PageHeader
        title="Clientes"
        description={
          clientes.length === 0
            ? "Vendedores que contratan el servicio"
            : `${clientes.length} cliente${clientes.length === 1 ? "" : "s"} registrado${clientes.length === 1 ? "" : "s"}`
        }
      >
        <ClienteFormSheet
          trigger="+ Nuevo cliente"
          triggerClassName="h-11 min-h-11 w-full rounded-[11px] bg-primary/80 font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto"
        />
      </PageHeader>

      <ClientesBrowser
        clientes={listItems}
        zonas={zonasActivas.map((z) => ({ id: z.id, nombre: z.nombre }))}
        mapaUrl={logistica?.cordonesMapaUrl ?? null}
        toolbarExtra={
          <CordonesConfigPanel
            zonas={zonas}
            mapaUrl={logistica?.cordonesMapaUrl ?? null}
            clientes={listItems.map((c) => ({
              id: c.id,
              nombre: c.nombre,
              tarifaPorEnvio: c.tarifaPorEnvio,
              tarifas: c.tarifas,
            }))}
          />
        }
      >
        <div className="space-y-3 pt-1 md:space-y-4 md:pt-0">
          <TiendasPendientesSection tiendas={tiendasPendientes} />
        </div>
      </ClientesBrowser>
    </div>
  );
}
