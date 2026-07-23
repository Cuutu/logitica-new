"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Home, List, Plus, Receipt, User } from "lucide-react";
import { ClienteNuevoEnvioMethodDialog } from "@/components/cliente/cliente-nuevo-envio-method-dialog";

const links = [
  { kind: "action" as const, label: "Nuevo", icon: Plus },
  { kind: "link" as const, href: "/cliente/envios", label: "Envíos", icon: List },
  {
    kind: "link" as const,
    href: "/cliente",
    label: "Inicio",
    icon: Home,
    exact: true,
  },
  {
    kind: "link" as const,
    href: "/cliente/facturacion",
    label: "Facturación",
    icon: Receipt,
  },
  { kind: "link" as const, href: "/cliente/cuenta", label: "Perfil", icon: User },
];

export function ClienteDesktopNav() {
  const pathname = usePathname();
  const [nuevoOpen, setNuevoOpen] = useState(false);

  return (
    <>
      <ClienteNuevoEnvioMethodDialog open={nuevoOpen} onOpenChange={setNuevoOpen} />

      <nav
        className="hidden gap-1 overflow-x-auto border-t border-border/60 px-2 py-2 md:flex"
        aria-label="Navegación portal"
      >
        {links.map((item) => {
          if (item.kind === "action") {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => setNuevoOpen(true)}
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            );
          }

          const { href, label, icon: Icon, exact } = item;
          const active = exact
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
