import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { isPortalSyntheticEmail } from "@/lib/portal-login-utils";
import { ClienteCambiarPasswordForm } from "@/components/cliente/cliente-cambiar-password-form";
import { ClienteContactoForm } from "@/components/cliente/cliente-contacto-form";
import { ClienteLogoForm } from "@/components/cliente/cliente-logo-form";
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
        logoUrl: true,
        seguimientoMostrarWhatsapp: true,
        seguimientoMostrarTelefono: true,
        seguimientoMostrarEmail: true,
        _count: { select: { envios: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, nombre: true },
    }),
  ]);

  if (!cliente || !user) return null;

  const loginEmail = isPortalSyntheticEmail(user.email) ? null : user.email;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mi cuenta"
        description="Datos de tu empresa y acceso al portal"
      />

      <section className="surface-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Foto de perfil</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Logo de tu tienda. Aparece cuando la logística ve tus cargas.
          </p>
        </div>
        <ClienteLogoForm logoUrl={cliente.logoUrl} nombre={cliente.nombre} />
      </section>

      <dl className="surface-card divide-y overflow-hidden text-sm">
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Empresa</dt>
          <dd className="font-medium sm:col-span-2">{cliente.nombre}</dd>
        </div>
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Usuario</dt>
          <dd className="sm:col-span-2 font-medium">{user.nombre}</dd>
        </div>
        {loginEmail ? (
          <div className="grid gap-1 p-4 sm:grid-cols-3">
            <dt className="text-muted-foreground">Email de acceso</dt>
            <dd className="sm:col-span-2">{loginEmail}</dd>
          </div>
        ) : null}
        <div className="grid gap-1 p-4 sm:grid-cols-3">
          <dt className="text-muted-foreground">Envíos totales</dt>
          <dd className="sm:col-span-2 tabular-nums">{cliente._count.envios}</dd>
        </div>
      </dl>

      <section className="surface-card space-y-4 p-5">
        <div>
          <h2 className="font-semibold">Contacto de la empresa</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Mail y teléfono para que la logística y los avisos de envío te
            encuentren. No es el usuario de login. Abajo elegís cuáles ven
            tus compradores para contactarte.
          </p>
        </div>
        <ClienteContactoForm
          email={cliente.email}
          telefono={cliente.telefono}
          publico={{
            whatsapp: cliente.seguimientoMostrarWhatsapp,
            telefono: cliente.seguimientoMostrarTelefono,
            email: cliente.seguimientoMostrarEmail,
          }}
        />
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
