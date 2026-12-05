"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { navItems } from "@/components/admin/admin-nav";
import {
  MAS_KEY,
  dividirBarraInferior,
  isAdminNavActive,
  itemActivoBarra,
} from "@/components/admin/admin-bottom-nav";

/**
 * Inicio · Envíos · Asignación · Rutas fijos; "Más" abre el resto de las
 * secciones visibles del menú principal (sin los ítems `hidden`).
 */
const { principales, mas } = dividirBarraInferior(navItems);

function TabIcon({
  icon: Icon,
  active,
  minimized,
}: {
  icon: LucideIcon;
  active: boolean;
  minimized: boolean;
}) {
  return (
    <Icon
      className={cn(
        "size-5 transition-transform duration-300",
        minimized && "scale-95",
        active && "stroke-[2.25px]",
      )}
      aria-hidden
    />
  );
}

function NavItem({
  href,
  label,
  icon,
  active,
  minimized,
  setItemRef,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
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
      <TabIcon icon={icon} active={active} minimized={minimized} />
      <GlassTabLabel minimized={minimized}>{label}</GlassTabLabel>
    </Link>
  );
}

export function AdminGlassBottomNav() {
  const pathname = usePathname();
  const minimized = useTabBarMinimize();
  const barRef = useRef<HTMLDivElement>(null);
  const [masOpen, setMasOpen] = useState(false);

  const activo = itemActivoBarra(pathname, principales, mas);
  const masActivo = activo === MAS_KEY;
  const pillKey = masOpen ? MAS_KEY : activo;

  const { setItemRef, style, visible } = useSlidingPill(
    barRef,
    pillKey,
    minimized,
  );

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 md:hidden"
      aria-label="Accesos rápidos"
    >
      <GlassTabEdgeFade />
      <GlassTabShell minimized={minimized}>
        <div
          ref={barRef}
          className="relative flex w-full items-stretch justify-between gap-0.5"
        >
          <GlassTabSlidingPill style={style} visible={visible} />

          {principales.map((item) => (
            <NavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={activo === item.href}
              minimized={minimized}
              setItemRef={setItemRef}
            />
          ))}

          {mas.length > 0 ? (
            <button
              type="button"
              ref={(node) => setItemRef(MAS_KEY, node)}
              onClick={() => setMasOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={masOpen}
              aria-current={masActivo ? "page" : undefined}
              className={glassTabItemClass({
                active: masActivo || masOpen,
                minimized,
              })}
            >
              <TabIcon
                icon={MoreHorizontal}
                active={masActivo || masOpen}
                minimized={minimized}
              />
              <GlassTabLabel minimized={minimized}>Más</GlassTabLabel>
            </button>
          ) : null}
        </div>
      </GlassTabShell>

      <Sheet open={masOpen} onOpenChange={setMasOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <SheetHeader className="px-4 pb-0 pt-4 text-left">
            <SheetTitle>Más secciones</SheetTitle>
          </SheetHeader>
          <ul className="grid grid-cols-3 gap-2 px-4 pb-2">
            {mas.map((item) => {
              const Icon = item.icon;
              const active = isAdminNavActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMasOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-3 text-center text-xs font-medium transition-colors touch-manipulation",
                      active
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-border/70 text-foreground hover:bg-muted/40 active:bg-muted/60",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-5",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                      aria-hidden
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
