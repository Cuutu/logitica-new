"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  Home,
  List,
  Plus,
  History,
  Receipt,
  Plug,
  User,
} from "lucide-react";

const links = [
  { href: "/cliente", label: "Inicio", icon: Home, exact: true },
  { href: "/cliente/envios", label: "Envíos", icon: List },
  { href: "/cliente/nuevo", label: "Nuevo", icon: Plus },
  { href: "/cliente/historial", label: "Historial", icon: History },
  { href: "/cliente/integraciones", label: "Tiendas", icon: Plug },
  { href: "/cliente/facturacion", label: "Facturación", icon: Receipt },
  { href: "/cliente/cuenta", label: "Cuenta", icon: User },
];

export function ClienteNav() {
  const pathname = usePathname();

  return (
    <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4 pb-2">
      {links.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              buttonVariants({
                variant: active ? "secondary" : "ghost",
                size: "sm",
              }),
              "min-h-10 shrink-0",
            )}
          >
            <Icon className="mr-1 size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
