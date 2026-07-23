import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { ClienteCambiarPasswordForm } from "@/components/cliente/cliente-cambiar-password-form";
import { PageHeader } from "@/components/admin/page-header";

export default async function ClienteCuentaPage() {
  const session = await requireCliente();

  const [cliente, user] = await Promise.all([
    prisma.cliente.findUnique({
      where: { id: session.user.clienteId! },
      select: {
        nombre: true,
        email: true,
        telefono: true,
        _count: { select: { portalUsers: true, envios: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, nombre: true, createdAt: true },
    }),
  ]);

  if (!cliente || !user) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi cuenta"
        description="Datos de tu empresa y acceso al portal"
      />

      <dl className="surface-card divide-y overflow-hidden text-sm">
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Empresa</dt>
          <dd className="font-medium sm:col-span-2">{cliente.nombre}</dd>
        </div>
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Tu email</dt>
          <dd className="sm:col-span-2">{user.email}</dd>
        </div>
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Contacto empresa</dt>
          <dd className="sm:col-span-2">
            {cliente.email ?? "—"}
            {cliente.telefono ? ` · ${cliente.telefono}` : ""}
          </dd>
        </div>
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Envíos totales</dt>
          <dd className="sm:col-span-2 tabular-nums">{cliente._count.envios}</dd>
        </div>
      </dl>

      <section className="surface-card space-y-3 p-5">
        <h2 className="font-semibold">Notificaciones</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Avisos de envíos (creado, en camino, entregado, incidencia) van al
          email de la empresa y usuarios del portal. Configurá el email de
          contacto con tu operador logístico.
        </p>
      </section>

      <section className="surface-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Cambiar contraseña</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Usá una contraseña distinta a la temporal de invitación.
          </p>
        </div>
        <ClienteCambiarPasswordForm />
      </section>
    </div>
  );
}
