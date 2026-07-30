"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Home, List, Plus, Receipt, User } from "lucide-react";
import { ClienteNuevoEnvioMethodDialog } from "@/components/cliente/cliente-nuevo-envio-method-dialog";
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

const leftItems = [
  { kind: "action" as const, key: "nuevo", label: "Nuevo", icon: Plus },
  { kind: "link" as const, href: "/cliente/envios", label: "Envíos", icon: List },
] as const;

const rightItems = [
  {
    kind: "link" as const,
    href: "/cliente/facturacion",
    label: "Facturación",
    icon: Receipt,
  },
  { kind: "link" as const, href: "/cliente/cuenta", label: "Perfil", icon: User },
] as const;

const inicioHref = "/cliente";

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Bottom nav estilo logística — siempre visible. */
export function ClienteGlassBottomNav() {
  const pathname = usePathname();
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);

  const inicioActive = isActive(pathname, inicioHref, true);
  const sideActive =
    [...leftItems, ...rightItems].find(
      (item) =>
        item.kind === "link" && isActive(pathname, item.href),
    );
  const activeKey =
    sideActive && sideActive.kind === "link" ? sideActive.href : null;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    activeKey,
    minimized,
  );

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
              {leftItems.map((item) => {
                if (item.kind === "action") {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setNuevoOpen(true)}
                      className={glassTabItemClass({ minimized })}
                    >
                      <Icon
                        className={cn(
                          "size-5 transition-transform duration-300",
                          minimized && "scale-95",
                        )}
                        aria-hidden
                      />
                      <GlassTabLabel minimized={minimized}>
                        {item.label}
                      </GlassTabLabel>
                    </button>
                  );
                }

                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    ref={(node) => setItemRef(item.href, node)}
                    aria-current={active ? "page" : undefined}
                    className={glassTabItemClass({ active, minimized })}
                  >
                    <Icon
                      className={cn(
                        "size-5 transition-transform duration-300",
                        minimized && "scale-95",
                        active && "stroke-[2.25px]",
                      )}
                      aria-hidden
                    />
                    <GlassTabLabel minimized={minimized}>
                      {item.label}
                    </GlassTabLabel>
                  </Link>
                );
              })}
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
              {rightItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    ref={(node) => setItemRef(item.href, node)}
                    aria-current={active ? "page" : undefined}
                    className={glassTabItemClass({ active, minimized })}
                  >
                    <Icon
                      className={cn(
                        "size-5 transition-transform duration-300",
                        minimized && "scale-95",
                        active && "stroke-[2.25px]",
                      )}
                      aria-hidden
                    />
                    <GlassTabLabel minimized={minimized}>
                      {item.label}
                    </GlassTabLabel>
                  </Link>
                );
              })}
            </div>
          </div>
        </GlassTabShell>
      </nav>
    </>
  );
}
