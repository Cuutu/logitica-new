import Link from "next/link";
import { requireChofer } from "@/lib/session";
import { ChoferPushSettings } from "@/components/chofer/chofer-push-settings";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOutChofer } from "@/app/chofer/actions";
import { Button } from "@/components/ui/button";

export default async function ChoferAjustesPage() {
  const session = await requireChofer();

  return (
    <div className="min-h-dvh bg-gradient-to-b from-teal-50/80 to-background pb-safe">
      <div className="mx-auto max-w-lg px-4 py-6">
        <Link
          href="/chofer"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "mb-4")}
        >
          ← Mi ruta
        </Link>

        <h1 className="text-xl font-bold">Ajustes</h1>
        <p className="text-sm text-muted-foreground">{session.user.nombre}</p>

        <div className="mt-6 space-y-4">
          <ChoferPushSettings />

          <section className="surface-card space-y-3 p-5 text-sm text-muted-foreground">
            <h2 className="font-semibold text-foreground">Cuenta</h2>
            <p>Instalá la app desde el banner inferior para acceso rápido.</p>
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
