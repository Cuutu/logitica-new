import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/tenant";
import { toggleLogisticaActiva, updateLogistica, updateLogisticaBranding } from "@/app/superadmin/actions";
import { LogisticaAdminUsersPanel } from "@/components/superadmin/logistica-admin-users-panel";
import { LogisticaDangerZone } from "@/components/superadmin/logistica-danger-zone";
import { LogisticaPricingForm } from "@/components/superadmin/logistica-pricing-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayRangeAr } from "@/lib/timezone-ar";

export default async function LogisticaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;

  const logistica = await prisma.logistica.findUnique({
    where: { id },
    include: {
      _count: { select: { choferes: true, clientes: true, users: true } },
      users: {
        where: { rol: { in: ["ADMIN", "SUPERVISOR"] } },
        select: { id: true, email: true, nombre: true, rol: true, activo: true },
      },
    },
  });

  if (!logistica) notFound();

  const today = todayRangeAr();
  const [enviosTotal, enviosHoy] = await Promise.all([
    prisma.envio.count({ where: { cliente: { logisticaId: id } } }),
    prisma.envio.count({
      where: {
        cliente: { logisticaId: id },
        createdAt: today,
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/superadmin/logisticas"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Logísticas
        </Link>
        <Badge variant={logistica.activa ? "default" : "secondary"}>
          {logistica.activa ? "Activa" : "Inactiva"}
        </Badge>
      </div>

      <div>
        <h1 className="text-2xl font-semibold">{logistica.nombre}</h1>
        <p className="text-muted-foreground">{logistica.slug}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Envíos total</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{enviosTotal}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Envíos hoy</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{enviosHoy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Equipo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              {logistica._count.choferes} choferes · {logistica._count.clientes}{" "}
              clientes
            </p>
          </CardContent>
        </Card>
      </div>

      <Card id="editar">
        <CardHeader>
          <CardTitle>Editar</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={async (fd) => {
              "use server";
              await updateLogistica(id, {
                nombre: String(fd.get("nombre") ?? ""),
                slug: String(fd.get("slug") ?? ""),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input
                id="nombre"
                name="nombre"
                defaultValue={logistica.nombre}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug</Label>
              <Input
                id="slug"
                name="slug"
                defaultValue={logistica.slug}
                required
              />
            </div>
            <Button type="submit">Guardar</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Branding</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            action={async (fd) => {
              "use server";
              await updateLogisticaBranding(id, {
                logoUrl: String(fd.get("logoUrl") ?? ""),
                colorPrimary: String(fd.get("colorPrimary") ?? ""),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="logoUrl">Logo URL</Label>
              <Input
                id="logoUrl"
                name="logoUrl"
                type="url"
                placeholder="https://…/logo.png"
                defaultValue={logistica.logoUrl ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="colorPrimary">Color primario</Label>
              <div className="flex items-center gap-3">
                <Input
                  id="colorPrimary"
                  name="colorPrimary"
                  placeholder="#2563eb"
                  defaultValue={logistica.colorPrimary ?? ""}
                  className="max-w-xs"
                />
                {logistica.colorPrimary && (
                  <span
                    className="size-8 rounded-md border"
                    style={{ backgroundColor: logistica.colorPrimary }}
                  />
                )}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Se ve en panel /admin de esta logística (logo + color ícono).
            </p>
            <Button type="submit">Guardar branding</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Estado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Al desactivar, todos los usuarios de esta logística quedan bloqueados
            hasta reactivarla.
          </p>
          <form
            action={async () => {
              "use server";
              await toggleLogisticaActiva(id, !logistica.activa);
            }}
          >
            <Button
              type="submit"
              variant={logistica.activa ? "destructive" : "default"}
            >
              {logistica.activa ? "Desactivar logística" : "Activar logística"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <LogisticaPricingForm
        logisticaId={id}
        precioPorEntrega={Number(logistica.precioPorEntrega)}
      />

      <Card>
        <CardHeader>
          <CardTitle>Usuarios admin</CardTitle>
        </CardHeader>
        <CardContent>
          <LogisticaAdminUsersPanel
            logisticaId={id}
            users={logistica.users}
          />
        </CardContent>
      </Card>

      <LogisticaDangerZone
        logisticaId={id}
        logisticaNombre={logistica.nombre}
      />
    </div>
  );
}
