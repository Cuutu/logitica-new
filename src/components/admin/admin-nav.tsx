"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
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
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems: { href: string; label: string; icon: LucideIcon; exact?: boolean }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/en-vivo", label: "En vivo", icon: Radio },
  { href: "/admin/envios", label: "Envíos", icon: Package },
  { href: "/admin/integraciones", label: "Integraciones", icon: Plug },
  { href: "/admin/etiquetas", label: "Etiquetas", icon: Tag },
  { href: "/admin/mapa", label: "Mapa", icon: Map },
  { href: "/admin/rutas", label: "Rutas", icon: Route },
  { href: "/admin/informes", label: "Informes", icon: BarChart3 },
  { href: "/admin/liquidaciones", label: "Liquidaciones", icon: Wallet },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/choferes", label: "Choferes", icon: Truck },
  { href: "/admin/auditoria", label: "Auditoría", icon: ScrollText },
];

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-0.5">
      {navItems.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-primary-foreground shadow-sm ring-1 ring-sidebar-primary/30"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
            )}
          >
            <Icon
              className={cn(
                "size-4 shrink-0",
                active ? "text-sidebar-primary" : "opacity-70",
              )}
            />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
