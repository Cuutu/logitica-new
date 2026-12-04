import type { Metadata } from "next";
import {
  AccesoEstadoCard,
  AccesoPrimaryLink,
  AccesoSecondaryLink,
  AccesoShell,
} from "@/components/acceso/acceso-shell";
import { lookupResetToken } from "@/lib/password-reset";
import { NuevaPasswordForm } from "./nueva-password-form";

export const metadata: Metadata = {
  title: "Elegí una contraseña nueva",
  // El token va en la URL: que no viaje como Referer a ningún lado.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ token: string }>;
};

function PedirOtro({
  creadoPorAdmin,
  logisticaNombre,
}: {
  creadoPorAdmin: boolean;
  logisticaNombre: string | null;
}) {
  if (creadoPorAdmin) {
    return (
      <p className="text-xs text-white/40">
        Este link te lo mandó {logisticaNombre ?? "tu logística"}: pediles uno
        nuevo. Si tu cuenta tiene email, también podés pedirlo vos.
      </p>
    );
  }
  return null;
}

export default async function RecuperarTokenPage({ params }: PageProps) {
  const { token } = await params;
  const lookup = await lookupResetToken(token);

  if (lookup.estado === "valido") {
    return (
      <AccesoShell>
        <NuevaPasswordForm
          token={token}
          nombre={lookup.nombre}
          loginLabel={lookup.loginLabel}
        />
      </AccesoShell>
    );
  }

  const acciones = (
    <>
      <AccesoPrimaryLink href="/recuperar">Pedir un link nuevo</AccesoPrimaryLink>
      <AccesoSecondaryLink href="/login">Ir al login</AccesoSecondaryLink>
    </>
  );

  return (
    <AccesoShell>
      {lookup.estado === "invalido" ? (
        <AccesoEstadoCard titulo="Link inválido" acciones={acciones}>
          <p>
            No encontramos este link. Revisá que esté completo (a veces se corta
            al copiarlo) o pedí uno nuevo.
          </p>
        </AccesoEstadoCard>
      ) : lookup.estado === "usado" ? (
        <AccesoEstadoCard
          titulo="Este link ya se usó"
          tone="warning"
          acciones={acciones}
        >
          <p>
            Cada link sirve una sola vez y deja de valer cuando pedís uno más
            nuevo. Si ya cambiaste la contraseña, ingresá con la nueva.
          </p>
          <PedirOtro
            creadoPorAdmin={lookup.creadoPorAdmin}
            logisticaNombre={lookup.logisticaNombre}
          />
        </AccesoEstadoCard>
      ) : lookup.estado === "vencido" ? (
        <AccesoEstadoCard
          titulo="Este link venció"
          tone="warning"
          acciones={acciones}
        >
          <p>
            Por seguridad, los links para cambiar la contraseña vencen. Pedí
            uno nuevo y usalo apenas te llegue.
          </p>
          <PedirOtro
            creadoPorAdmin={lookup.creadoPorAdmin}
            logisticaNombre={lookup.logisticaNombre}
          />
        </AccesoEstadoCard>
      ) : (
        <AccesoEstadoCard
          titulo="Tu usuario está desactivado"
          tone="warning"
          acciones={<AccesoSecondaryLink href="/login">Ir al login</AccesoSecondaryLink>}
        >
          <p>
            No podés cambiar la contraseña de un usuario desactivado. Hablá con{" "}
            {lookup.logisticaNombre ?? "tu logística"} para que lo reactiven.
          </p>
        </AccesoEstadoCard>
      )}
    </AccesoShell>
  );
}
