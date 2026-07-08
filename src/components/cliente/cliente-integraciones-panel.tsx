"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  getClienteMercadolibreConnectUrl,
  getClienteTiendanubeConnectUrl,
  syncClienteIntegracion,
} from "@/app/cliente/actions";
import { ExternalLink, RefreshCw } from "lucide-react";

type Integracion = {
  id: string;
  plataforma: string;
  storeName: string | null;
  storeId: string;
  activa: boolean;
  ultimoSync: Date | null;
  _count: { envios: number };
};

export function ClienteIntegracionesPanel({
  integraciones,
  tnConfigured,
  mlConfigured,
}: {
  integraciones: Integracion[];
  tnConfigured: boolean;
  mlConfigured: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function connect(fn: () => Promise<{ url?: string; error?: string }>) {
    startTransition(async () => {
      const result = await fn();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.url) window.location.href = result.url;
    });
  }

  function sync(id: string) {
    startTransition(async () => {
      const result = await syncClienteIntegracion(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Sync: ${result.created ?? 0} nuevos, ${result.skipped ?? 0} omitidos`,
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="surface-card space-y-3 p-4">
          <h3 className="font-semibold">Tiendanube</h3>
          <p className="text-sm text-muted-foreground">
            Pedidos pagos entran como envíos automáticamente.
          </p>
          <Button
            type="button"
            className="min-h-11 w-full"
            disabled={pending || !tnConfigured}
            onClick={() => connect(getClienteTiendanubeConnectUrl)}
          >
            <ExternalLink className="mr-2 size-4" />
            Conectar tienda
          </Button>
          {!tnConfigured && (
            <p className="text-xs text-amber-800">No habilitado en este servidor</p>
          )}
        </div>

        <div className="surface-card space-y-3 p-4">
          <h3 className="font-semibold">Mercado Libre Flex</h3>
          <p className="text-sm text-muted-foreground">
            Ventas Flex de tu cuenta ML → envíos pendientes.
          </p>
          <Button
            type="button"
            className="min-h-11 w-full"
            disabled={pending || !mlConfigured}
            onClick={() => connect(getClienteMercadolibreConnectUrl)}
          >
            <ExternalLink className="mr-2 size-4" />
            Conectar ML
          </Button>
          {!mlConfigured && (
            <p className="text-xs text-amber-800">No habilitado en este servidor</p>
          )}
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">Tiendas conectadas</h3>
        </div>
        {integraciones.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            Sin integraciones — conectá Tiendanube o Mercado Libre arriba
          </p>
        ) : (
          <ul className="divide-y">
            {integraciones.map((i) => (
              <li
                key={i.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-medium">{i.storeName ?? i.storeId}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.plataforma} · {i._count.envios} envíos
                    {i.ultimoSync &&
                      ` · sync ${new Intl.DateTimeFormat("es-AR", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(i.ultimoSync))}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={i.activa ? "default" : "secondary"}>
                    {i.activa ? "Activa" : "Pausada"}
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending || !i.activa}
                    onClick={() => sync(i.id)}
                  >
                    <RefreshCw className="mr-1 size-3.5" />
                    Sync 7 días
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
