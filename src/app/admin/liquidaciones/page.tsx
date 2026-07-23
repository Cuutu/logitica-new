import Link from "next/link";
import { Building2, Truck, ChevronRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PageHeader } from "@/components/admin/page-header";
import { cn } from "@/lib/utils";

const opciones = [
  {
    href: "/admin/liquidaciones/clientes",
    title: "Clientes",
    subtitle: "Lo que te deben las tiendas",
    detail: "Envíos sin liquidar y facturas pendientes de cobro.",
    icon: Building2,
    accent: "text-emerald-600 dark:text-emerald-400",
    iconBg: "bg-emerald-500/15",
    badge: "Cobrar",
    badgeIcon: ArrowDownLeft,
  },
  {
    href: "/admin/liquidaciones/choferes",
    title: "Choferes",
    subtitle: "Lo que vas a pagar",
    detail: "Liquidá rutas y marcá pagado a cada chofer.",
    icon: Truck,
    accent: "text-amber-600 dark:text-amber-400",
    iconBg: "bg-amber-500/15",
    badge: "Pagar",
    badgeIcon: ArrowUpRight,
  },
] as const;

export default async function LiquidacionesHubPage() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <PageHeader
        title="Liquidaciones"
        description="Cobrá tiendas y pagá choferes desde acá."
      />

      <ul className="space-y-3">
        {opciones.map((o) => {
          const Icon = o.icon;
          const BadgeIcon = o.badgeIcon;
          return (
            <li key={o.href}>
              <Link
                href={o.href}
                className={cn(
                  "surface-card flex items-start gap-4 p-4 transition-colors",
                  "active:bg-muted/40 hover:bg-muted/30",
                )}
              >
                <span
                  className={cn(
                    "flex size-12 shrink-0 items-center justify-center rounded-2xl",
                    o.iconBg,
                    o.accent,
                  )}
                >
                  <Icon className="size-6" />
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold">{o.title}</span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                        o.iconBg,
                        o.accent,
                      )}
                    >
                      <BadgeIcon className="size-3" />
                      {o.badge}
                    </span>
                  </span>
                  <span className={cn("block text-sm font-medium", o.accent)}>
                    {o.subtitle}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {o.detail}
                  </span>
                </span>
                <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
