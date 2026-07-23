"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { History, Route as RouteIcon, Settings } from "lucide-react";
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

const items = [
  { href: "/chofer", label: "Jornada", icon: RouteIcon, exact: true },
  { href: "/chofer/historial", label: "Historial", icon: History },
  { href: "/chofer/ajustes", label: "Ajustes", icon: Settings },
] as const;

export function ChoferBottomNav() {
  const pathname = usePathname();
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);

  if (pathname.startsWith("/chofer/escaneo")) return null;

  const activeKey =
    items.find(({ href, ...item }) =>
      "exact" in item && item.exact
        ? pathname === href
        : pathname.startsWith(href),
    )?.href ?? null;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    activeKey,
    minimized,
  );

  return (
    <nav
      aria-label="Navegación del chofer"
      className="fixed inset-x-0 bottom-0 z-30"
    >
      <GlassTabEdgeFade className="h-24" />
      <GlassTabShell minimized={minimized} className="pt-3">
        <div ref={barRef} className="relative grid w-full grid-cols-3 gap-0.5">
          <GlassTabSlidingPill style={style} visible={visible} />

          {items.map(({ href, label, icon: Icon, ...item }) => {
            const active =
              "exact" in item && item.exact
                ? pathname === href
                : pathname.startsWith(href);

            return (
              <Link
                key={href}
                href={href}
                ref={(node) => setItemRef(href, node)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  glassTabItemClass({ active, minimized }),
                  "min-h-14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  minimized && "min-h-12",
                )}
              >
                <Icon
                  className={cn(
                    "size-5 transition-transform duration-300",
                    minimized && "scale-95",
                  )}
                  strokeWidth={active ? 2.4 : 1.8}
                />
                <GlassTabLabel minimized={minimized} className="font-semibold text-[11px]">
                  {label}
                </GlassTabLabel>
              </Link>
            );
          })}
        </div>
      </GlassTabShell>
    </nav>
  );
}
