import Link from "next/link";
import { Download } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function InformesExportMenu({ period }: { period: number }) {
  const base = `/api/admin/informes/export?dias=${period}`;

  const links = [
    { href: base, label: "Resumen CSV" },
    { href: `${base}&tipo=envios`, label: "Envíos CSV" },
    { href: `${base}&tipo=rutas`, label: "Rutas CSV" },
    { href: `${base}&format=xlsx&tipo=full`, label: "Excel completo" },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "min-h-10")}
        >
          <Download className="mr-1.5 size-4" />
          {l.label}
        </Link>
      ))}
    </div>
  );
}
