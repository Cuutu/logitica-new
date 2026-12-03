import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { clienteWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { ConectarTiendanubeOAuth } from "@/components/integraciones/conectar-tiendanube-oauth";
import { ConectarMercadolibreOAuth } from "@/components/integraciones/conectar-mercadolibre-oauth";
import { ConectarTiendanubeManual } from "@/components/integraciones/conectar-tiendanube-manual";
import { ConectarTiendanubeCode } from "@/components/integraciones/conectar-tiendanube-code";
import { IntegracionActions } from "@/components/integraciones/integracion-actions";
import { isTiendanubeConfigured, tiendanubeCallbackUrl, appBaseUrl, tiendanubeWebhookUrl } from "@/lib/tiendanube/config";
import {
  isMercadolibreConfigured,
  mercadolibreCallbackUrl,
  mercadolibreWebhookUrl,
} from "@/lib/mercadolibre/config";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Link from "next/link";

type PageProps = {
  searchParams: Promise<{
    error?: string;
    connected?: string;
    oauth_code?: string;
    hint?: string;
  }>;
};

function formatDt(d: Date | null) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default async function IntegracionesPage({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const clienteScope = clienteWhereLogistica(logisticaId);
  const { error, connected, oauth_code, hint } = await searchParams;

  const [integraciones, clientes, logs] = await Promise.all([
    prisma.integracion.findMany({
      where: { cliente: clienteScope },
      include: {
        cliente: { select: { nombre: true } },
        _count: { select: { envios: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.cliente.findMany({
      where: clienteScope,
      orderBy: { nombre: "asc" },
    }),
    prisma.integracionLog.findMany({
      where: { integracion: { cliente: clienteScope } },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        integracion: {
          select: { storeName: true, plataforma: true },
        },
      },
    }),
  ]);

  const tnConfigured = isTiendanubeConfigured();
  const mlConfigured = isMercadolibreConfigured();
  const appBase = appBaseUrl();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integraciones"
        description="Conectá tiendas online — pedidos entran como envíos pendientes"
      />

      {connected && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-100">
          Tienda conectada: <strong>{connected}</strong>
        </div>
      )}
      {hint && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
          {decodeURIComponent(hint)}
        </div>
      )}
      {oauth_code && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-100">
          Code OAuth recibido — elegí cliente abajo y <strong>Conectar con code</strong>{" "}
          (vence ~5 min).
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-100">
          {decodeURIComponent(error)}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Mercado Libre Flex — OAuth</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Beta privada / parked. Requiere{" "}
              <code className="rounded bg-muted px-1">
                MERCADOLIBRE_FLEX_ENABLED=true
              </code>{" "}
              + credenciales. Solo import inbound (sin sync outbound completo).
            </p>
          </div>
          <AdminWriteOnly>
            <ConectarMercadolibreOAuth
              clientes={clientes}
              configured={mlConfigured}
            />
          </AdminWriteOnly>
          <p className="text-[11px] text-muted-foreground">
            Callback:{" "}
            <code className="rounded bg-muted px-1">
              {mercadolibreCallbackUrl()}
            </code>
            <br />
            Webhook:{" "}
            <code className="rounded bg-muted px-1">
              {mercadolibreWebhookUrl()}
            </code>
          </p>
        </div>

        <div className="surface-card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Tiendanube — OAuth</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Flujo oficial. El dueño de la tienda autoriza tukit.
            </p>
          </div>
          <AdminWriteOnly>
            <ConectarTiendanubeOAuth
              clientes={clientes}
              configured={tnConfigured}
            />
          </AdminWriteOnly>
          <p className="text-[11px] text-muted-foreground">
            Callback:{" "}
            <code className="rounded bg-muted px-1">{tiendanubeCallbackUrl()}</code>
          </p>
        </div>

        <div className="surface-card space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Tiendanube — Manual</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Access token real post-OAuth (no code, no client secret).
            </p>
          </div>
          <AdminWriteOnly>
            <ConectarTiendanubeManual clientes={clientes} />
          </AdminWriteOnly>
        </div>
      </div>

      <div className="surface-card space-y-4 border-amber-200/80 bg-amber-50/30 p-5 dark:border-amber-900/40 dark:bg-amber-950/20">
        <div>
          <h2 className="font-semibold">Recuperar OAuth (error 500 TN)</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Si la URL de TN tiene{" "}
            <code className="rounded bg-muted px-1">code=...</code> pero no llega
            a tukit, pegalo acá. Vence en ~5 min.
          </p>
        </div>
        <AdminWriteOnly>
          <ConectarTiendanubeCode
            clientes={clientes}
            initialCode={oauth_code ?? ""}
          />
        </AdminWriteOnly>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Tiendas conectadas</h2>
        </div>
        {integraciones.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Ninguna tienda conectada todavía
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tienda</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Envíos</TableHead>
                <TableHead>Último sync</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {integraciones.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>
                    <div className="font-medium">
                      {i.storeName ?? i.storeId}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {i.plataforma} · ID {i.storeId}
                    </div>
                    {i.plataforma === "TIENDANUBE" && (
                      <div className="mt-1 max-w-[220px] truncate font-mono text-[10px] text-muted-foreground">
                        {tiendanubeWebhookUrl(i.id)}
                      </div>
                    )}
                    {i.plataforma === "MERCADOLIBRE" && (
                      <Link
                        href={`/admin/integraciones/mercadolibre/${i.id}`}
                        className="mt-1 block text-xs text-primary hover:underline"
                      >
                        Ver webhooks crudos
                      </Link>
                    )}
                  </TableCell>
                  <TableCell>{i.cliente.nombre}</TableCell>
                  <TableCell>{i._count.envios}</TableCell>
                  <TableCell className="text-sm tabular-nums">
                    {formatDt(i.ultimoSync)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={i.activa ? "default" : "secondary"}>
                      {i.activa ? "Activa" : "Pausada"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <AdminWriteOnly>
                      <IntegracionActions
                        integracionId={i.id}
                        activa={i.activa}
                        plataforma={i.plataforma}
                      />
                    </AdminWriteOnly>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Actividad reciente</h2>
        </div>
        {logs.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Sin logs todavía
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Tienda</TableHead>
                <TableHead>Evento</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="text-sm tabular-nums">
                    {formatDt(log.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">
                    {log.integracion.storeName ?? log.integracion.plataforma}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={log.nivel === "ERROR" ? "destructive" : "secondary"}
                    >
                      {log.mensaje}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                    {log.detalle ? (
                      log.detalle.startsWith("c") && log.detalle.length > 20 ? (
                        <Link
                          href={`/admin/envios/${log.detalle}`}
                          className="text-primary hover:underline"
                        >
                          Ver envío
                        </Link>
                      ) : (
                        log.detalle
                      )
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="surface-card p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Setup Mercado Libre Developers</p>
        <ol className="mt-2 list-inside list-decimal space-y-1">
          <li>Crear app en developers.mercadolibre.com.ar</li>
          <li>
            Permisos: Usuarios lectura,{" "}
            <strong>Venta y envíos lectura</strong>
          </li>
          <li>
            OAuth: Authorization Code + <strong>Refresh Token</strong>
          </li>
          <li>Negocio: Mercado Libre</li>
          <li>
            Tópicos: <code className="rounded bg-muted px-1">Orders</code>,{" "}
            <code className="rounded bg-muted px-1">Shipments</code>,{" "}
            <code className="rounded bg-muted px-1">flex-handshakes</code>
          </li>
          <li>Redirect URI = callback de arriba</li>
          <li>
            Notifications URL ={" "}
            <code className="rounded bg-muted px-1">{mercadolibreWebhookUrl()}</code>
          </li>
          <li>
            Variables Vercel: MERCADOLIBRE_APP_ID, MERCADOLIBRE_APP_SECRET
          </li>
        </ol>
        <p className="mt-3 text-xs">
          Solo importa envíos Flex (<code>self_service</code>). Entrega en ML
          sigue con app Envíos Flex de Mercado Libre.
        </p>
      </div>

      <div className="surface-card p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Setup Tiendanube Partners</p>
        <ol className="mt-2 list-inside list-decimal space-y-1">
          <li>Crear app en partners.tiendanube.com</li>
          <li>
            Permisos:{" "}
            <code className="rounded bg-muted px-1">read_orders</code>,{" "}
            <code className="rounded bg-muted px-1">write_orders</code>,{" "}
            <code className="rounded bg-muted px-1">read_fulfillment_orders</code>,{" "}
            <code className="rounded bg-muted px-1">write_fulfillment_orders</code>
          </li>
          <li>Entregado en tukit → sync auto a TN (pedido marcado entregado)</li>
          <li>Redirect URL = callback de arriba</li>
          <li>Webhooks LGPD en pestaña Privacidad (ver abajo)</li>
          <li>Variables Vercel: TIENDANUBE_APP_ID, TIENDANUBE_APP_SECRET, TIENDANUBE_USER_AGENT</li>
        </ol>
        <p className="mt-3 font-medium text-foreground">Probar E2E</p>
        <ol className="mt-1 list-inside list-decimal space-y-1">
          <li>Conectar tienda (OAuth) → sync automático últimos 7 días</li>
          <li>
            <strong>Diagnóstico</strong> en tabla tiendas — verifica webhooks y pedidos
            importables
          </li>
          <li>Pedido pagado con envío propio → aparece en Envíos</li>
          <li>Chofer entrega → TN recibe tracking + estado entregado</li>
          <li>CLI: <code className="rounded bg-muted px-1">npx tsx scripts/tiendanube-smoke.ts</code></li>
        </ol>
        <div className="mt-3 space-y-1 font-mono text-[11px]">
          <p>store redact: {appBase}/api/webhooks/tiendanube/lgpd/store-redact</p>
          <p>customers redact: {appBase}/api/webhooks/tiendanube/lgpd/customers-redact</p>
          <p>customers data: {appBase}/api/webhooks/tiendanube/lgpd/customers-data-request</p>
        </div>
      </div>
    </div>
  );
}
