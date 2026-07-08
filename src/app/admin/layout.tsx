import { requireAdmin } from "@/lib/session";
import { signOut } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { AdminPanelProvider } from "@/components/admin/admin-panel-context";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();

  const canWrite = session.user.rol === "ADMIN";

  const signOutForm = (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <Button
        type="submit"
        variant="outline"
        size="sm"
        className="w-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent"
      >
        Salir
      </Button>
    </form>
  );

  return (
    <AdminPanelProvider canWrite={canWrite} rol={session.user.rol}>
      <AdminShell
        userName={session.user.nombre}
        rol={session.user.rol}
        logisticaNombre={session.user.logisticaNombre}
        signOutForm={signOutForm}
      >
        {children}
      </AdminShell>
    </AdminPanelProvider>
  );
}
