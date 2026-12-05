"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Home,
  LayoutDashboard,
  Package,
  Map,
  Route,
  Users,
  Truck,
  ScrollText,
  Radio,
  Tag,
  BarChart3,
  Plug,
  Wallet,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Menú principal. La barra inferior móvil también lo usa (respeta `hidden`). */
export const navItems: {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  /** Oculto en nav por ahora — rutas siguen existiendo */
  hidden?: boolean;
}[] = [
  { href: "/admin/inicio", label: "Inicio", icon: Home, exact: true },
  // TEMP oculto — reemplazado por /admin/inicio; ruta sigue existiendo
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true, hidden: true },
  // TEMP oculto — no borrar
  { href: "/admin/en-vivo", label: "En vivo", icon: Radio, hidden: true },
  { href: "/admin/envios", label: "Envíos", icon: Package },
  { href: "/admin/asignacion", label: "Asignación", icon: Sparkles },
  // TEMP oculto — no borrar
  { href: "/admin/integraciones", label: "Integraciones", icon: Plug, hidden: true },
  // TEMP oculto — no borrar
  { href: "/admin/etiquetas", label: "Etiquetas", icon: Tag, hidden: true },
  // TEMP oculto — mapa integrado en /admin/rutas
  { href: "/admin/mapa", label: "Mapa", icon: Map, hidden: true },
  { href: "/admin/rutas", label: "Rutas", icon: Route },
  { href: "/admin/informes", label: "Informes", icon: BarChart3 },
  { href: "/admin/liquidaciones", label: "Liquidaciones", icon: Wallet },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/choferes", label: "Choferes", icon: Truck },
  // TEMP oculto — no borrar
  { href: "/admin/auditoria", label: "Auditoría", icon: ScrollText, hidden: true },
];

export function AdminNavProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);
  const key = `${pathname}?${searchParams.toString()}`;
  const prevKey = useRef(key);

  useEffect(() => {
    if (prevKey.current === key) return;
    prevKey.current = key;
    setVisible(true);
    setActive(true);
    const done = window.setTimeout(() => setActive(false), 180);
    const hide = window.setTimeout(() => setVisible(false), 420);
    return () => {
      window.clearTimeout(done);
      window.clearTimeout(hide);
    };
  }, [key]);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[80] h-0.5 overflow-hidden"
      aria-hidden
    >
      <div
        className={cn(
          "h-full bg-primary transition-all duration-300 ease-out",
          active ? "w-full opacity-100" : "w-full opacity-0",
        )}
        style={{
          transformOrigin: "left",
          transform: active ? "scaleX(1)" : "scaleX(0.15)",
        }}
      />
    </div>
  );
}

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  return (
    <nav className="flex flex-col gap-1">
      {navItems
        .filter((item) => !item.hidden)
        .map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        const pending = isPending && pendingHref === item.href;

        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch
            onClick={(e) => {
              if (
                e.metaKey ||
                e.ctrlKey ||
                e.shiftKey ||
                e.altKey ||
                e.button !== 0
              ) {
                return;
              }
              e.preventDefault();
              setPendingHref(item.href);
              onNavigate?.();
              startTransition(() => {
                router.push(item.href);
              });
            }}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[inset_0_0_0_1px_rgba(5,186,117,0.28)]"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
              pending && "opacity-80",
            )}
          >
            {active || pending ? (
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-sidebar-primary",
                  pending && !active && "animate-pulse",
                )}
              />
            ) : null}
            <Icon
              className={cn(
                "size-4 shrink-0 transition-colors",
                active || pending
                  ? "text-sidebar-primary"
                  : "opacity-65 group-hover:opacity-100",
              )}
            />
            <span className="flex-1">{item.label}</span>
            {pending ? (
              <span
                className="size-1.5 animate-pulse rounded-full bg-sidebar-primary"
                aria-hidden
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
