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

type NavLink = {
  kind: "link";
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  featured?: boolean;
};

type NavAction = {
  kind: "action";
  key: string;
  label: string;
  icon: typeof Plus;
};

const items: Array<NavLink | NavAction> = [
  { kind: "action", key: "nuevo", label: "Nuevo", icon: Plus },
  { kind: "link", href: "/cliente/envios", label: "Envíos", icon: List },
  {
    kind: "link",
    href: "/cliente",
    label: "Inicio",
    icon: Home,
    exact: true,
    featured: true,
  },
  { kind: "link", href: "/cliente/facturacion", label: "Facturación", icon: Receipt },
  { kind: "link", href: "/cliente/cuenta", label: "Perfil", icon: User },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function ClienteGlassBottomNav() {
  const pathname = usePathname();
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);

  const sideLink = items.find(
    (item): item is NavLink =>
      item.kind === "link" &&
      !item.featured &&
      isActive(pathname, item.href, item.exact),
  );
  const activeKey = sideLink?.href ?? null;
  const featuredActive = isActive(pathname, "/cliente", true);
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
        <GlassTabEdgeFade className="h-24" />
        <GlassTabShell minimized={minimized} contentClassName="px-1">
          <div ref={barRef} className="relative flex w-full items-end justify-between gap-0.5">
            <GlassTabSlidingPill
              style={style}
              visible={visible && !featuredActive}
            />

            {items.map((item) => {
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
                    <GlassTabLabel minimized={minimized}>{item.label}</GlassTabLabel>
                  </button>
                );
              }

              const { href, label, icon: Icon, exact, featured } = item;
              const active = isActive(pathname, href, exact);

              if (featured) {
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative z-[1] flex flex-[1.15] flex-col items-center touch-manipulation transition-[margin,gap] duration-300",
                      minimized ? "-mt-3 gap-0" : "-mt-5 gap-0.5",
                    )}
                  >
                    <span
                      className={cn(
                        "flex items-center justify-center rounded-full border-4 border-background text-primary-foreground shadow-lg shadow-black/30 transition-all duration-300",
                        minimized ? "size-10" : "size-12",
                        active
                          ? "bg-primary ring-2 ring-primary/35"
                          : "bg-primary/95 hover:bg-primary active:scale-95",
                      )}
                    >
                      <Icon
                        className={cn(
                          "transition-all duration-300",
                          minimized ? "size-[1.15rem]" : "size-5",
                        )}
                        aria-hidden
                      />
                    </span>
                    <GlassTabLabel
                      minimized={minimized}
                      className={cn(
                        "text-[10px] font-semibold",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {label}
                    </GlassTabLabel>
                  </Link>
                );
              }

              return (
                <Link
                  key={href}
                  href={href}
                  ref={(node) => setItemRef(href, node)}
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
                  <GlassTabLabel minimized={minimized}>{label}</GlassTabLabel>
                </Link>
              );
            })}
          </div>
        </GlassTabShell>
      </nav>
    </>
  );
}
