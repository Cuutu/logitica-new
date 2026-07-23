"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Route, Wallet, BarChart3, Users, Home } from "lucide-react";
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
  { href: "/admin/rutas", label: "Rutas", icon: Route },
  { href: "/admin/liquidaciones", label: "Liquidar", icon: Wallet },
] as const;

const rightItems = [
  { href: "/admin/informes", label: "Informes", icon: BarChart3 },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
] as const;

const inicioHref = "/admin/inicio";

function isNavActive(pathname: string, href: string) {
  if (href === "/admin/liquidaciones") {
    return pathname.startsWith("/admin/liquidaciones");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
  minimized,
  setItemRef,
}: {
  href: string;
  label: string;
  icon: typeof Route;
  active: boolean;
  minimized: boolean;
  setItemRef: (key: string, node: HTMLElement | null) => void;
}) {
  return (
    <Link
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
}

export function AdminGlassBottomNav() {
  const pathname = usePathname();
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);
  const inicioActive = isNavActive(pathname, inicioHref);

  const sideActive =
    [...leftItems, ...rightItems].find(({ href }) =>
      isNavActive(pathname, href),
    )?.href ?? null;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    sideActive,
    minimized,
  );

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 md:hidden"
      aria-label="Accesos rápidos"
    >
      <GlassTabEdgeFade />
      <GlassTabShell minimized={minimized}>
        <div ref={barRef} className="relative flex w-full items-end justify-between gap-0.5">
          <GlassTabSlidingPill style={style} visible={visible && !inicioActive} />

          <div className="relative z-[1] flex min-w-0 flex-1 items-stretch gap-0.5">
            {leftItems.map(({ href, label, icon }) => (
              <NavItem
                key={href}
                href={href}
                label={label}
                icon={icon}
                active={isNavActive(pathname, href)}
                minimized={minimized}
                setItemRef={setItemRef}
              />
            ))}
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
                "flex items-center justify-center rounded-full border-4 border-background shadow-lg shadow-black/30 transition-all duration-300",
                minimized ? "size-11" : "size-14",
                inicioActive
                  ? "bg-primary text-primary-foreground ring-2 ring-primary/35"
                  : "bg-primary/95 text-primary-foreground hover:bg-primary active:scale-95",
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
            {rightItems.map(({ href, label, icon }) => (
              <NavItem
                key={href}
                href={href}
                label={label}
                icon={icon}
                active={isNavActive(pathname, href)}
                minimized={minimized}
                setItemRef={setItemRef}
              />
            ))}
          </div>
        </div>
      </GlassTabShell>
    </nav>
  );
}
