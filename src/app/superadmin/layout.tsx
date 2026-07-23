import { requireSuperAdmin } from "@/lib/tenant";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { TukitLogo } from "@/components/landing/tukit-logo";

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
            <TukitLogo
              compact
              className="text-foreground [&_span]:text-foreground [&_span_span]:text-foreground/45"
            />
            <p className="mt-1 text-xs text-muted-foreground">Superadmin</p>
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
