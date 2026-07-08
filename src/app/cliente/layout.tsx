import type { Metadata, Viewport } from "next";
import { Package } from "lucide-react";
import { requireCliente } from "@/lib/session";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ClienteNav } from "@/components/cliente/cliente-nav";

export const metadata: Metadata = {
  title: "Portal cliente — Reparto",
  description: "Tus envíos y pedidos",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Reparto",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function ClienteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireCliente();

  return (
    <div className="min-h-dvh bg-gradient-to-b from-teal-50/60 to-background pb-safe">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="size-4" />
            </div>
            <div>
              <p className="text-sm font-bold leading-none">Portal cliente</p>
              <p className="text-xs text-muted-foreground">{session.user.nombre}</p>
            </div>
          </div>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <Button type="submit" variant="ghost" size="sm">
              Salir
            </Button>
          </form>
        </div>
        <ClienteNav />
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
