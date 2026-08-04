import { requireSuperAdmin } from "@/lib/tenant";
import { signOut } from "@/lib/auth";
import { SuperadminShell } from "@/components/superadmin/superadmin-shell";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSuperAdmin();

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <SuperadminShell
      userName={session.user.nombre}
      signOutAction={signOutAction}
    >
      {children}
    </SuperadminShell>
  );
}
