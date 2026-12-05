"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  History,
  Home,
  Inbox,
  List,
  MoreHorizontal,
  Plus,
  Receipt,
  User,
} from "lucide-react";
import { ClienteNuevoEnvioMethodDialog } from "@/components/cliente/cliente-nuevo-envio-method-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  GlassTabEdgeFade,
  GlassTabLabel,
  GlassTabShell,
  GlassTabSlidingPill,
  glassTabItemClass,
  useSlidingPill,
  useTabBarMinimize,
} from "@/components/ui/glass-tab-bar";

const envios = { href: "/cliente/envios", label: "Envíos", icon: List } as const;
const pedidos = {
  href: "/cliente/integraciones",
  label: "Pedidos",
  icon: Inbox,
} as const;

/** Lo menos usado va dentro de "Más". */
const masItems = [
  { href: "/cliente/historial", label: "Historial", icon: History },
  { href: "/cliente/facturacion", label: "Facturación", icon: Receipt },
  { href: "/cliente/cuenta", label: "Perfil", icon: User },
] as const;

const MAS_KEY = "mas";
const inicioHref = "/cliente";

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function contadorLabel(n: number) {
  return n > 99 ? "99+" : String(n);
}

/** Bottom nav estilo logística — siempre visible. */
export function ClienteGlassBottomNav({
  pedidosPendientes = 0,
}: {
  /** Pedidos de integraciones esperando revisión (badge en "Pedidos"). */
  pedidosPendientes?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);

  const inicioActive = isActive(pathname, inicioHref, true);
  const masActive = masItems.some((item) => isActive(pathname, item.href));
  const activeKey = isActive(pathname, envios.href)
    ? envios.href
    : isActive(pathname, pedidos.href)
      ? pedidos.href
      : masActive
        ? MAS_KEY
        : null;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    activeKey,
    minimized,
  );

  const iconClass = (active: boolean) =>
    cn(
      "size-5 transition-transform duration-300",
      minimized && "scale-95",
      active && "stroke-[2.25px]",
    );

  const enviosActive = activeKey === envios.href;
  const pedidosActive = activeKey === pedidos.href;

  return (
    <>
      <ClienteNuevoEnvioMethodDialog open={nuevoOpen} onOpenChange={setNuevoOpen} />

      <nav
        className="fixed inset-x-0 bottom-0 z-40"
        aria-label="Navegación portal"
      >
        <GlassTabEdgeFade />
        <GlassTabShell minimized={minimized}>
          <div
            ref={barRef}
            className="relative flex w-full items-end justify-between gap-0.5"
          >
            <GlassTabSlidingPill
              style={style}
              visible={visible && !inicioActive}
            />

            <div className="relative z-[1] flex min-w-0 flex-1 items-stretch gap-0.5">
              <button
                type="button"
                onClick={() => setNuevoOpen(true)}
                className={glassTabItemClass({ minimized })}
              >
                <Plus className={iconClass(false)} aria-hidden />
                <GlassTabLabel minimized={minimized}>Nuevo</GlassTabLabel>
              </button>

              <Link
                href={envios.href}
                ref={(node) => setItemRef(envios.href, node)}
                aria-current={enviosActive ? "page" : undefined}
                className={glassTabItemClass({ active: enviosActive, minimized })}
              >
                <envios.icon className={iconClass(enviosActive)} aria-hidden />
                <GlassTabLabel minimized={minimized}>{envios.label}</GlassTabLabel>
              </Link>
            </div>

            <Link
              href={inicioHref}
              aria-current={inicioActive ? "page" : undefined}
              className={cn(
                "relative z-[1] flex w-[4.25rem] shrink-0 flex-col items-center touch-manipulation transition-[gap,margin] duration-300",
                minimized ? "-mt-4 gap-0" : "-mt-7 gap-1",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-full border-4 border-background text-primary-foreground shadow-lg shadow-black/30 transition-all duration-300",
                  minimized ? "size-11" : "size-14",
                  inicioActive
                    ? "bg-primary ring-2 ring-primary/35"
                    : "bg-primary/95 hover:bg-primary active:scale-95",
                )}
              >
                <Home
                  className={cn(
                    "transition-all duration-300",
                    minimized ? "size-5" : "size-6",
                    inicioActive && "stroke-[2.25px]",
                  )}
                  aria-hidden
                />
              </span>
              <GlassTabLabel
                minimized={minimized}
                className={cn(
                  "text-[10px] font-semibold",
                  inicioActive ? "text-primary" : "text-muted-foreground",
                )}
              >
                Inicio
              </GlassTabLabel>
            </Link>

            <div className="relative z-[1] flex min-w-0 flex-1 items-stretch gap-0.5">
              <Link
                href={pedidos.href}
                ref={(node) => setItemRef(pedidos.href, node)}
                aria-current={pedidosActive ? "page" : undefined}
                aria-label={
                  pedidosPendientes > 0
                    ? `Pedidos, ${pedidosPendientes} esperando revisión`
                    : undefined
                }
                className={glassTabItemClass({ active: pedidosActive, minimized })}
              >
                <span className="relative">
                  <pedidos.icon className={iconClass(pedidosActive)} aria-hidden />
                  {pedidosPendientes > 0 ? (
                    <span
                      className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold tabular-nums leading-none text-primary-foreground ring-2 ring-background"
                      aria-hidden
                    >
                      {contadorLabel(pedidosPendientes)}
                    </span>
                  ) : null}
                </span>
                <GlassTabLabel minimized={minimized}>{pedidos.label}</GlassTabLabel>
              </Link>

              <DropdownMenu>
                <DropdownMenuTrigger
                  ref={(node: HTMLElement | null) => setItemRef(MAS_KEY, node)}
                  aria-current={masActive ? "page" : undefined}
                  className={glassTabItemClass({ active: masActive, minimized })}
                >
                  <MoreHorizontal className={iconClass(masActive)} aria-hidden />
                  <GlassTabLabel minimized={minimized}>Más</GlassTabLabel>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  side="top"
                  sideOffset={8}
                  className="min-w-44"
                >
                  {masItems.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <DropdownMenuItem
                        key={item.href}
                        className={cn("gap-2 py-2.5", active && "text-primary")}
                        onClick={() => router.push(item.href)}
                      >
                        <item.icon className="size-4" aria-hidden />
                        {item.label}
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </GlassTabShell>
      </nav>
    </>
  );
}
