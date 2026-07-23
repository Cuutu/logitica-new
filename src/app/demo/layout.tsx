import type { Metadata } from "next";
import { MarketingShell } from "@/components/landing/marketing-shell";

export const metadata: Metadata = {
  title: "Demo — Panel de operación",
  description:
    "Probá el panel de reparto de tukit.app: asigná envíos, seguí choferes y mostrá el tracking al destinatario.",
  alternates: { canonical: "/demo" },
  openGraph: {
    title: "Demo — tukit.app",
    description:
      "Tu reparto de hoy, en una pantalla. Demo interactiva del panel de operación.",
    url: "/demo",
  },
};

export default function DemoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MarketingShell navMode="page">{children}</MarketingShell>;
}
