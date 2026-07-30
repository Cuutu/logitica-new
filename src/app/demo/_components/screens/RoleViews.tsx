"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  Home,
  List,
  MapPin,
  Navigation,
  Package,
  Plus,
  Receipt,
  Search,
  Truck,
  User,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  GlassTabLabel,
  GlassTabSlidingPill,
  glassTabItemClass,
  useSlidingPill,
  useTabBarMinimize,
} from "@/components/ui/glass-tab-bar";
import { DEMO_CLIENTES, DEMO_DRIVERS } from "../mock-data";
import { useDemoScrollClass } from "../demo-shell-mode";
import {
  DEMO_STATUS_LABEL,
  demoStatusBuckets,
  type DemoOrder,
} from "../types";

type ClienteTab = "inicio" | "envios" | "facturacion" | "perfil";

const TIENDA = DEMO_CLIENTES[0]!;

function ProgressBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className={cn(
          "h-full rounded-full transition-[width]",
          pct >= 80
            ? "bg-primary"
            : pct >= 40
              ? "bg-amber-500"
              : "bg-muted-foreground/40",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ChoferViewScreen({
  orders,
  onMarkDelivered,
}: {
  orders: DemoOrder[];
  onMarkDelivered: (id: string) => void;
}) {
  const mine = orders
    .filter((o) => o.driverId === "d1")
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  const next =
    mine.find((o) => o.status === "en_camino" || o.status === "asignado") ??
    null;
  const driver = DEMO_DRIVERS[0]!;

  return (
    <div className="space-y-4 px-4 pb-4 pt-4">
      <header>
        <p className="text-[11px] font-medium uppercase tracking-wider text-primary">
          Vista chofer
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Demo · {driver.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tu recorrido de hoy · {mine.length} paradas
        </p>
      </header>

      {next ? (
        <section className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-primary">
            Próxima parada
          </p>
          <p className="mt-1.5 text-lg font-semibold">{next.address}</p>
          <p className="text-sm text-muted-foreground">
            {next.barrio} · #{next.id}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Navigation className="size-4" />
              Cómo llegar
            </button>
            <button
              type="button"
              onClick={() => onMarkDelivered(next.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border/80 py-2.5 text-sm font-semibold"
            >
              <Check className="size-4" />
              Entregué
            </button>
          </div>
        </section>
      ) : (
        <section className="surface-card p-4 text-center text-sm text-muted-foreground">
          No hay paradas pendientes. Buen laburo.
        </section>
      )}

      <ul className="space-y-2">
        {mine.map((o) => (
          <li
            key={o.id}
            className={cn(
              "surface-card flex items-center gap-3 px-3.5 py-3",
              o.status === "entregado" && "opacity-55",
            )}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-bold">
              {o.orden}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{o.address}</p>
              <p className="text-[11px] text-muted-foreground">
                {DEMO_STATUS_LABEL[o.status]}
              </p>
            </div>
            <MapPin className="size-4 text-muted-foreground" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ClienteBottomNav({
  tab,
  onTab,
}: {
  tab: ClienteTab;
  onTab: (t: ClienteTab) => void;
}) {
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);
  const items: {
    id: ClienteTab | "nuevo";
    label: string;
    icon: typeof Home;
    featured?: boolean;
  }[] = [
    { id: "nuevo", label: "Nuevo", icon: Plus },
    { id: "envios", label: "Envíos", icon: List },
    { id: "inicio", label: "Inicio", icon: Home, featured: true },
    { id: "facturacion", label: "Facturación", icon: Receipt },
    { id: "perfil", label: "Perfil", icon: User },
  ];

  const sideActive =
    tab !== "inicio" ? items.find((i) => i.id === tab && !i.featured)?.id ?? null : null;
  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    sideActive,
    minimized,
  );

  return (
    <nav
      className={cn(
        "relative z-40 shrink-0 px-2.5 transition-[padding,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        minimized ? "scale-[0.94] pb-0.5 pt-1.5" : "pb-1 pt-2",
      )}
    >
      <div
        ref={barRef}
        className={cn(
          "relative flex items-end justify-between gap-0.5 border border-white/12 bg-background/80 shadow-lg shadow-black/30 backdrop-blur-2xl",
          "transition-[padding,border-radius] duration-300",
          minimized ? "rounded-2xl px-1 py-1" : "rounded-[1.35rem] px-1 py-1.5",
        )}
      >
        <GlassTabSlidingPill style={style} visible={visible && tab !== "inicio"} />

        {items.map((item) => {
          const Icon = item.icon;
          const active = item.id !== "nuevo" && tab === item.id;

          if (item.featured) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTab("inicio")}
                className={cn(
                  "relative z-[1] flex flex-[1.15] flex-col items-center transition-[margin,gap] duration-300",
                  minimized ? "-mt-3 gap-0" : "-mt-5 gap-0.5",
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full border-4 border-background text-primary-foreground shadow-lg transition-all duration-300",
                    minimized ? "size-10" : "size-12",
                    active ? "bg-primary ring-2 ring-primary/35" : "bg-primary/95",
                  )}
                >
                  <Icon className={cn(minimized ? "size-[1.15rem]" : "size-5")} />
                </span>
                <GlassTabLabel
                  minimized={minimized}
                  className={cn(
                    "text-[10px] font-semibold",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </GlassTabLabel>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              ref={(node) => {
                if (item.id !== "nuevo") setItemRef(item.id, node);
              }}
              onClick={() => {
                if (item.id === "nuevo") onTab("envios");
                else onTab(item.id);
              }}
              className={glassTabItemClass({ active, minimized })}
            >
              <Icon
                className={cn(
                  "size-5 transition-transform duration-300",
                  minimized && "scale-95",
                  active && "stroke-[2.25px]",
                )}
              />
              <GlassTabLabel minimized={minimized}>{item.label}</GlassTabLabel>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** Lo único que ve el destinatario: link público de seguimiento. */
function SeguimientoPreview({
  order,
  onClose,
}: {
  order: DemoOrder;
  onClose: () => void;
}) {
  const steps = ["pendiente", "asignado", "en_camino", "entregado"] as const;
  const idx = steps.indexOf(order.status);
  const driver = DEMO_DRIVERS.find((d) => d.id === order.driverId);

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-background max-md:fixed">
      <header className="flex items-center justify-between border-b border-border/70 px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          className="text-sm font-medium text-primary"
        >
          ← Volver
        </button>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Link destinatario
        </span>
        <span className="w-12" />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Package className="size-5" />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          Seguimiento de envío
        </p>
        <h2 className="mt-1 text-center text-xl font-semibold">
          {order.address}
        </h2>
        <p className="mt-0.5 text-center font-mono text-xs text-muted-foreground">
          #{order.id} · {order.barrio}
        </p>
        {driver ? (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Chofer:{" "}
            <span className="font-medium text-foreground">{driver.name}</span>
          </p>
        ) : null}

        <div className="surface-card mt-6 p-5">
          <p className="mb-4 text-center text-sm text-muted-foreground">
            Progreso del envío
          </p>
          <div className="flex items-start justify-between gap-1">
            {["Recibido", "Asignado", "En camino", "Entregado"].map(
              (label, i) => {
                const done = i <= idx;
                const active = i === idx;
                return (
                  <div
                    key={label}
                    className="flex flex-1 flex-col items-center gap-2"
                  >
                    <div
                      className={cn(
                        "flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold",
                        done
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-border text-muted-foreground",
                        active &&
                          "ring-2 ring-primary/30 ring-offset-2 ring-offset-background",
                      )}
                    >
                      {done && i < idx ? (
                        <Check className="size-4" />
                      ) : (
                        i + 1
                      )}
                    </div>
                    <span
                      className={cn(
                        "text-center text-[10px]",
                        active ? "font-semibold" : "text-muted-foreground",
                      )}
                    >
                      {label}
                    </span>
                  </div>
                );
              },
            )}
          </div>
          <p className="mt-4 text-center text-sm font-medium">
            {DEMO_STATUS_LABEL[order.status]}
          </p>
        </div>
        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Así lo ve tu comprador con el link. Sin login.
        </p>
      </div>
    </div>
  );
}

/** Portal de la tienda (rol CLIENTE) — no es el destinatario. */
export function ClienteViewScreen({ orders }: { orders: DemoOrder[] }) {
  const [tab, setTab] = useState<ClienteTab>("inicio");
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const scrollClass = useDemoScrollClass();

  const counts = useMemo(() => demoStatusBuckets(orders), [orders]);

  const porChofer = useMemo(() => {
    return DEMO_DRIVERS.map((d) => {
      const list = orders.filter((o) => o.driverId === d.id);
      const entregados = list.filter((o) => o.status === "entregado").length;
      const total = list.length;
      return {
        ...d,
        total,
        entregados,
        progress: total ? Math.round((entregados / total) * 100) : 0,
        enCurso: total > 0 && entregados < total,
      };
    }).filter((c) => c.total > 0);
  }, [orders]);

  const trackingOrder = orders.find((o) => o.id === trackingId) ?? null;

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {trackingOrder ? (
        <SeguimientoPreview
          order={trackingOrder}
          onClose={() => setTrackingId(null)}
        />
      ) : null}

      <div className={scrollClass}>
        {tab === "inicio" ? (
          <div className="space-y-5 px-4 pb-4 pt-4">
            <header>
              <h1 className="text-2xl font-semibold tracking-tight">Inicio</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {TIENDA.name}
              </p>
            </header>

            <button
              type="button"
              onClick={() => setTab("envios")}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              <Plus className="size-4" />
              Nuevo envío
            </button>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                readOnly
                placeholder="Destinatario, teléfono, código..."
                className="h-11 w-full rounded-xl border border-border/80 bg-muted/30 pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  {
                    label: "No asignado",
                    value: counts.pendiente,
                    text: "text-blue-400",
                  },
                  {
                    label: "En camino",
                    value: counts.en_camino,
                    text: "text-amber-400",
                  },
                  {
                    label: "Entregado",
                    value: counts.entregado,
                    text: "text-emerald-400",
                  },
                ] as const
              ).map((k) => (
                <div key={k.label} className="surface-card p-2.5">
                  <p
                    className={cn(
                      "text-[9px] font-medium uppercase tracking-wide",
                      k.text,
                    )}
                  >
                    {k.label}
                  </p>
                  <p className="mt-1.5 text-xl font-bold tabular-nums">
                    {k.value}
                  </p>
                </div>
              ))}
            </div>

            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                <Truck className="size-3.5" />
                Paquetes hoy
              </h2>
              <ul className="space-y-2">
                {porChofer.map((c) => (
                  <li
                    key={c.id}
                    className="rounded-xl border border-border/80 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{c.name}</span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                              c.enCurso
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {c.enCurso ? "En curso" : "Finalizada"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {c.entregados}/{c.total} entregados
                        </p>
                      </div>
                      <span className="text-lg font-bold tabular-nums">
                        {c.progress}%
                      </span>
                    </div>
                    <div className="mt-2.5">
                      <ProgressBar pct={c.progress} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : null}

        {tab === "envios" ? (
          <div className="pb-4">
            <header className="border-b border-border/70 px-4 py-3">
              <h1 className="text-xl font-semibold tracking-tight">Envíos</h1>
              <p className="text-xs text-muted-foreground">
                {orders.length} de {TIENDA.name}
              </p>
            </header>
            <ul className="divide-y divide-border/60">
              {orders.map((o) => {
                const driver = DEMO_DRIVERS.find((d) => d.id === o.driverId);
                return (
                  <li key={o.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-muted-foreground">
                          #{o.id}
                        </p>
                        <p className="mt-0.5 truncate text-sm font-medium">
                          {o.address}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {o.barrio}
                          {driver ? ` · ${driver.name}` : ""}
                        </p>
                      </div>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {DEMO_STATUS_LABEL[o.status]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTrackingId(o.id)}
                      className="mt-2 text-[11px] font-medium text-primary"
                    >
                      Ver link de seguimiento →
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {tab === "facturacion" ? (
          <div className="space-y-4 px-4 pb-4 pt-4">
            <header>
              <h1 className="text-xl font-semibold tracking-tight">
                Facturación
              </h1>
              <p className="text-xs text-muted-foreground">
                Liquidaciones de {TIENDA.name}
              </p>
            </header>
            <div className="surface-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Pendiente
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {TIENDA.deuda}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Período actual · demo
              </p>
            </div>
            <div className="surface-card divide-y divide-border/60">
              {[
                { label: "Junio 2026", monto: "$38.400", estado: "Pagada" },
                { label: "Mayo 2026", monto: "$41.200", estado: "Pagada" },
              ].map((l) => (
                <div
                  key={l.label}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{l.label}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {l.estado}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">
                    {l.monto}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {tab === "perfil" ? (
          <div className="space-y-4 px-4 pb-4 pt-4">
            <header>
              <h1 className="text-xl font-semibold tracking-tight">Perfil</h1>
              <p className="text-xs text-muted-foreground">Cuenta de tienda</p>
            </header>
            <div className="surface-card space-y-3 p-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Negocio
                </p>
                <p className="mt-0.5 font-medium">{TIENDA.name}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Contacto
                </p>
                <p className="mt-0.5 text-sm">ops@tiendanorte.com</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Envíos hoy
                </p>
                <p className="mt-0.5 text-sm tabular-nums">
                  {TIENDA.enviosHoy}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="shrink-0">
        <ClienteBottomNav tab={tab} onTab={setTab} />
      </div>
    </div>
  );
}
