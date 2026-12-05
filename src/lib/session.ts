import { authVigente } from "@/lib/auth-vigente";
import { cerrarSesionPath } from "@/lib/cerrar-sesion";
import { redirect } from "next/navigation";
import { isAdminPanelRole } from "@/lib/admin-access";
import { getAppMode, clearAppMode } from "@/lib/app-mode";
import { canManageLogistica } from "@/lib/capabilities";
import { resolveAuthorizedChofer } from "@/lib/chofer-profile";

export async function requireAdmin() {
  const session = await authVigente();
  if (!session?.user) redirect("/login");
  if (!isAdminPanelRole(session.user.rol)) redirect("/chofer");
  if (!session.user.logisticaId || session.user.logisticaActiva === false) {
    redirect(
      cerrarSesionPath("logistica_inactiva"),
    );
  }

  const mode = await getAppMode();
  if (mode === "CHOFER") {
    // Perfil se valida en requireChofer; si no hay, vuelve a gestión.
    redirect("/chofer");
  }

  return session;
}

export async function requireChofer() {
  const session = await authVigente();
  if (!session?.user) redirect("/login");

  const resolved = await resolveAuthorizedChofer({ userId: session.user.id });

  if ("error" in resolved) {
    if (resolved.code === "CHOFER_INACTIVE") {
      if (canManageLogistica(session.user)) {
        await clearAppMode();
        redirect("/admin/inicio?aviso=chofer_inactivo");
      }
      redirect("/login?relogin=1&reason=chofer_inactivo");
    }
    if (resolved.code === "NO_CHOFER_PROFILE") {
      if (canManageLogistica(session.user)) {
        await clearAppMode();
        redirect("/admin/inicio?aviso=sin_perfil_chofer");
      }
      redirect("/login");
    }
    if (canManageLogistica(session.user)) {
      await clearAppMode();
      redirect("/admin/inicio");
    }
    redirect("/login");
  }

  // Admin/supervisor: exige modo CHOFER (cookie). Sin cookie → gestión.
  // Manipular cookie sin perfil no alcanza: resolveAuthorizedChofer ya validó perfil.
  if (canManageLogistica(session.user)) {
    const mode = await getAppMode();
    if (mode !== "CHOFER") {
      redirect("/admin/inicio");
    }
  } else if (session.user.rol !== "CHOFER") {
    redirect("/admin");
  }

  return {
    ...session,
    user: {
      ...session.user,
      choferId: resolved.choferId,
      logisticaId: resolved.logisticaId,
    },
  };
}

export async function requireCliente() {
  const session = await authVigente();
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
