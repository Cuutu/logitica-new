"use client";

import Image from "next/image";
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
import { ENVIO_ORIGEN_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Link2, PlugZap, RefreshCw, Store } from "lucide-react";

type Integracion = {
  id: string;
  plataforma: string;
  storeName: string | null;
  storeId: string;
  activa: boolean;
  ultimoSync: Date | null;
  _count: { envios: number };
};

const PLATFORMS = [
  {
    key: "TIENDANUBE" as const,
    title: "Tiendanube",
    blurb: "Pedidos pagos → bandeja; vos enviás",
    cta: "Conectar tienda",
    logo: "/brand/tiendanube-icon.png",
    accent: "from-sky-500/15 via-transparent to-transparent",
    ring: "hover:ring-sky-500/25",
    connect: getClienteTiendanubeConnectUrl,
    configuredKey: "tn" as const,
  },
  {
    key: "MERCADOLIBRE" as const,
    title: "Mercado Libre Flex",
    blurb: "Pedidos pagos → bandeja; vos enviás",
    cta: "Conectar ML",
    logo: "/brand/mercadolibre-mark.png",
    accent: "from-amber-500/15 via-transparent to-transparent",
    ring: "hover:ring-amber-500/25",
    connect: getClienteMercadolibreConnectUrl,
    configuredKey: "ml" as const,
  },
];

function formatSync(d: Date | null) {
  if (!d) return null;
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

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

  const configured = { tn: tnConfigured, ml: mlConfigured };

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
        `Sync: ${result.created ?? 0} en bandeja, ${result.skipped ?? 0} omitidos`,
      );
      if (result.skipReasons?.length) {
        toast.message(result.skipReasons.join(" · "));
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3 px-0.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Conectar
            </p>
            <h2 className="text-base font-semibold tracking-tight">
              Elegí tu canal
            </h2>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {PLATFORMS.map((p) => {
            const ok = configured[p.configuredKey];
            return (
              <div
                key={p.key}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border border-border/70 bg-card/40 p-4 shadow-sm transition-all",
                  "ring-1 ring-transparent",
                  p.ring,
                  !ok && "opacity-80",
                )}
              >
                <div
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80",
                    p.accent,
                  )}
                  aria-hidden
                />
                <div className="relative flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background/80 shadow-sm backdrop-blur-sm">
                      <Image
                        src={p.logo}
                        alt=""
                        width={28}
                        height={28}
                        className="size-7 object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <h3 className="font-semibold leading-tight tracking-tight">
                        {p.title}
                      </h3>
                      <p className="mt-1 text-sm leading-snug text-muted-foreground">
                        {p.blurb}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <Button
                      type="button"
                      variant={ok ? "default" : "secondary"}
                      className="h-10 w-full justify-center gap-2 rounded-xl"
                      disabled={pending || !ok}
                      onClick={() => connect(p.connect)}
                    >
                      <Link2 className="size-4 opacity-80" />
                      {p.cta}
                    </Button>
                    {!ok && (
                      <p className="text-center text-[11px] text-amber-700 dark:text-amber-400/90">
                        No disponible en este entorno
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
              Activas
            </p>
            <h2 className="text-base font-semibold tracking-tight">
              Tiendas conectadas
            </h2>
          </div>
          {integraciones.length > 0 ? (
            <span className="rounded-full bg-muted/80 px-2.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {integraciones.length}
            </span>
          ) : null}
        </div>

        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card/30 shadow-sm">
          {integraciones.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <div className="mb-3 flex size-12 items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/30">
                <PlugZap className="size-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">Todavía no hay tiendas</p>
              <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                Conectá Tiendanube o Mercado Libre arriba. Los pedidos pagos
                llegan a la bandeja para que los envíes a logística.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {integraciones.map((i) => {
                const logo =
                  i.plataforma === "TIENDANUBE"
                    ? "/brand/tiendanube-icon.png"
                    : "/brand/mercadolibre-mark.png";
                const label =
                  ENVIO_ORIGEN_LABELS[
                    i.plataforma as keyof typeof ENVIO_ORIGEN_LABELS
                  ] ?? i.plataforma;
                const syncLabel = formatSync(i.ultimoSync);

                return (
                  <li
                    key={i.id}
                    className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/60 bg-background/70">
                        <Image
                          src={logo}
                          alt=""
                          width={22}
                          height={22}
                          className="size-5 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium leading-tight">
                            {i.storeName ?? i.storeId}
                          </p>
                          <Badge
                            variant={i.activa ? "default" : "secondary"}
                            className="h-5 px-1.5 text-[10px]"
                          >
                            {i.activa ? "Activa" : "Pausada"}
                          </Badge>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                          <Store className="size-3 opacity-70" />
                          <span>{label}</span>
                          <span aria-hidden>·</span>
                          <span className="tabular-nums">
                            {i._count.envios} envíos
                          </span>
                          {syncLabel ? (
                            <>
                              <span aria-hidden>·</span>
                              <span>sync {syncLabel}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 shrink-0 rounded-xl"
                      disabled={pending || !i.activa}
                      onClick={() => sync(i.id)}
                    >
                      <RefreshCw className="mr-1.5 size-3.5" />
                      Sync 7 días
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
