import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireCliente } from "@/lib/session";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { ClienteGlassBottomNav } from "@/components/cliente/cliente-glass-bottom-nav";
import { countPedidosPendientesRevision } from "@/lib/cliente-pedidos-pendientes";

export const metadata: Metadata = {
  title: "Portal cliente — tukit",
  description: "Tus envíos y pedidos",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "tukit",
  },
};

export const viewport: Viewport = {
  themeColor: "#050505",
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
  const [cliente, pedidosPendientes] = await Promise.all([
    prisma.cliente.findUnique({
      where: { id: session.user.clienteId! },
      select: { nombre: true },
    }),
    countPedidosPendientesRevision(session.user.clienteId!),
  ]);

  return (
    <div className="dark min-h-dvh bg-background text-foreground">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.13),transparent_68%)]" />

      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl supports-[backdrop-filter]:bg-background/75">
        <div className="relative mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/cliente"
            className="flex min-w-0 items-center gap-3 transition-opacity hover:opacity-90"
            aria-label="Inicio portal"
          >
            <Image
              src="/brand/tukit-mark.png"
              alt=""
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-xl"
              priority
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight tracking-tight">
                {cliente?.nombre ?? "Portal"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {session.user.nombre}
              </p>
            </div>
          </Link>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <Button type="submit" variant="ghost" size="sm" className="shrink-0">
              Salir
            </Button>
          </form>
        </div>
      </header>

      <main className="relative mx-auto max-w-3xl px-4 py-6 pb-28">
        {children}
      </main>

      <ClienteGlassBottomNav pedidosPendientes={pedidosPendientes} />
    </div>
  );
}
