import { requireChofer } from "@/lib/session";
import { ChoferPushSettings } from "@/components/chofer/chofer-push-settings";
import { signOutChofer } from "@/app/chofer/actions";
import { Button } from "@/components/ui/button";

export default async function ChoferAjustesPage() {
  const session = await requireChofer();

  return (
    <div className="bg-background bg-[radial-gradient(ellipse_at_top,rgba(5,186,117,0.11),transparent_42%)] pb-safe">
      <div className="mx-auto max-w-lg px-4 py-6">
        <h1 className="text-xl font-bold">Ajustes</h1>
        <p className="text-sm text-muted-foreground">{session.user.nombre}</p>

        <div className="mt-6 space-y-4">
          <ChoferPushSettings />

          <section className="surface-card space-y-3 p-5 text-sm text-muted-foreground">
            <h2 className="font-semibold text-foreground">Cuenta</h2>
            <p>Administrá tus avisos y el acceso a tu cuenta.</p>
            <form action={signOutChofer}>
              <Button type="submit" variant="outline" className="min-h-10 w-full">
                Cerrar sesión
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
