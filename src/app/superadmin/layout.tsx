import { requireSuperAdmin } from "@/lib/tenant";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSuperAdmin();

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Plataforma
            </p>
            <h1 className="text-lg font-semibold">Reparto — Superadmin</h1>
          </div>
          <nav className="flex items-center gap-2">
            <Link
              href="/superadmin"
              className="inline-flex h-8 items-center rounded-md px-3 text-sm hover:bg-muted"
            >
              Dashboard
            </Link>
            <Link
              href="/superadmin/logisticas"
              className="inline-flex h-8 items-center rounded-md px-3 text-sm hover:bg-muted"
            >
              Logísticas
            </Link>
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {session.user.nombre}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <Button type="submit" variant="outline" size="sm">
                Salir
              </Button>
            </form>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
