import { LogOut } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { AdminPanelProvider } from "@/components/admin/admin-panel-context";
import { AdminShell } from "@/components/admin/admin-shell";
import { CambiarModoChoferButton } from "@/components/admin/cambiar-modo-chofer";

/** Geocode de lotes en asignación / import puede pasar de 60s. */
export const maxDuration = 300;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  const canWrite = session.user.rol === "ADMIN";

  async function doSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  const signOutHeader = (
    <form action={doSignOut}>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        className="h-9 rounded-full px-4 text-sm font-medium"
      >
        Salir
      </Button>
    </form>
  );

  const signOutSidebar = (
    <form action={doSignOut}>
      <Button
        type="submit"
        variant="outline"
        size="sm"
        className="w-full justify-start gap-3 rounded-xl border-sidebar-border/70 bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      >
        <LogOut className="size-4" />
        Salir
      </Button>
    </form>
  );

  const modeSwitch = <CambiarModoChoferButton />;

  return (
    <AdminPanelProvider canWrite={canWrite} rol={session.user.rol}>
      <AdminShell
        userName={session.user.nombre}
        rol={session.user.rol}
        branding={
          session.user.logisticaNombre
            ? {
                nombre: session.user.logisticaNombre,
                logoUrl: session.user.logisticaLogoUrl,
                colorPrimary: session.user.logisticaColorPrimary,
              }
            : null
        }
        signOutHeader={signOutHeader}
        signOutForm={signOutSidebar}
        modeSwitch={modeSwitch}
      >
        {children}
      </AdminShell>
    </AdminPanelProvider>
  );
}
