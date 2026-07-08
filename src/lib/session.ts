import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { isAdminPanelRole } from "@/lib/admin-access";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isAdminPanelRole(session.user.rol)) redirect("/chofer");
  if (!session.user.logisticaId || session.user.logisticaActiva === false) {
    redirect(
      "/api/auth/signout?callbackUrl=/login?relogin=1%26reason=logistica_inactiva",
    );
  }
  return session;
}

export async function requireChofer() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.rol !== "CHOFER") redirect("/admin");
  return session;
}

export async function requireCliente() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.rol !== "CLIENTE" || !session.user.clienteId) {
    redirect("/login");
  }
  return session;
}

export {
  requireAdminPanel,
  requireAdminWrite,
} from "@/lib/admin-access";
export {
  requireSuperAdmin,
  requireLogisticaScope,
  requireLogisticaScopeAction,
} from "@/lib/tenant";
