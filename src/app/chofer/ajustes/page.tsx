import { requireChofer } from "@/lib/session";
import { canManageLogistica } from "@/lib/capabilities";
import { ChoferPushSettings } from "@/components/chofer/chofer-push-settings";
import { VolverAGestionButton } from "@/components/chofer/volver-a-gestion";
import { signOutChofer } from "@/app/chofer/actions";
import { Button } from "@/components/ui/button";

export default async function ChoferAjustesPage() {
  const session = await requireChofer();
  const showGestion = canManageLogistica(session.user);

  return (
    <div className="bg-background bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.11),transparent_42%)] pb-safe">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="text-xl font-bold">Ajustes</h1>
        <p className="text-sm text-muted-foreground">{session.user.nombre}</p>
        {showGestion ? (
          <p className="mt-1 text-xs font-medium text-[#05ba75]/90">Modo chofer</p>
        ) : null}

        <div className="mt-6 space-y-4">
          <ChoferPushSettings />

          {showGestion ? (
            <section className="surface-card space-y-3 p-5 text-sm text-muted-foreground">
              <h2 className="font-semibold text-foreground">Gestión</h2>
              <p>Volvé al panel de la logística sin cerrar sesión.</p>
              <VolverAGestionButton />
            </section>
          ) : null}

          <section className="surface-card space-y-3 p-5 text-sm text-muted-foreground">
            <h2 className="font-semibold text-foreground">Cuenta</h2>
            <p>Administrá tus avisos y el acceso a tu cuenta.</p>
            <form action={signOutChofer}>
              <Button type="submit" variant="outline" className="min-h-11 w-full">
                Cerrar sesión
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
