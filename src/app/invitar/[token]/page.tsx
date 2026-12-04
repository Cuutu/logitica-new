import type { Metadata } from "next";
import { AR_TZ } from "@/lib/timezone-ar";
import {
  AccesoEstadoCard,
  AccesoPrimaryLink,
  AccesoShell,
} from "@/components/acceso/acceso-shell";
import {
  getClienteInvitacionEstado,
  type ClienteInvitacionEstado,
} from "@/lib/portal-invitacion";
import {
  getChoferInvitacionEstado,
  type ChoferInvitacionEstado,
} from "@/lib/chofer-invitacion";
import {
  InvitacionChoferRegistroForm,
  InvitacionRegistroForm,
} from "./registro-form";

export const metadata: Metadata = {
  title: "Invitación",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ token: string }>;
};

function formatVence(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "numeric",
    month: "long",
  }).format(date);
}

function EstadoInvitacion({
  inv,
}: {
  inv: ClienteInvitacionEstado | ChoferInvitacionEstado | null;
}) {
  if (!inv) {
    return (
      <AccesoEstadoCard
        titulo="Link inválido"
        acciones={<AccesoPrimaryLink href="/login">Ir al login</AccesoPrimaryLink>}
      >
        <p>
          No encontramos esta invitación. Revisá que el link esté completo o
          pedile uno nuevo a tu logística.
        </p>
      </AccesoEstadoCard>
    );
  }

  const logistica = inv.logisticaNombre;

  switch (inv.estado) {
    case "usada":
      return (
        <AccesoEstadoCard
          titulo="Esta invitación ya se usó"
          tone="ok"
          acciones={
            <AccesoPrimaryLink href="/login">Iniciar sesión</AccesoPrimaryLink>
          }
        >
          {inv.kind === "cliente" ? (
            <p>
              El acceso al portal de{" "}
              <span className="text-white/80">{inv.clienteNombre}</span> ya está
              creado. Ingresá con el nombre de la tienda como usuario y tu
              contraseña.
            </p>
          ) : (
            <p>
              Ya creaste tu acceso de chofer en{" "}
              <span className="text-white/80">{logistica}</span>. Ingresá con tu
              email y contraseña.
            </p>
          )}
          <p className="text-xs text-white/40">
            ¿No te acordás la contraseña? En el login tocá “¿Olvidaste tu
            contraseña?”.
          </p>
        </AccesoEstadoCard>
      );
    case "vencida":
      return (
        <AccesoEstadoCard titulo="Esta invitación venció" tone="warning">
          <p>
            Venció el {formatVence(inv.expiresAt)}. Pedile a{" "}
            <span className="text-white/80">{logistica}</span> un link nuevo.
          </p>
        </AccesoEstadoCard>
      );
    case "anulada":
      return (
        <AccesoEstadoCard
          titulo="Esta invitación fue reemplazada"
          tone="warning"
        >
          <p>
            <span className="text-white/80">{logistica}</span> generó una
            invitación más nueva y esta quedó anulada. Usá el último link que
            te mandaron o pedí uno nuevo.
          </p>
        </AccesoEstadoCard>
      );
    case "no_disponible":
      return (
        <AccesoEstadoCard titulo="Invitación no disponible" tone="warning">
          <p>
            Esta invitación de{" "}
            <span className="text-white/80">{logistica}</span> ya no está
            disponible. Contactate con ellos para más información.
          </p>
        </AccesoEstadoCard>
      );
    case "valida":
      return null;
  }
}

export default async function InvitarPage({ params }: PageProps) {
  const { token } = await params;
  const [clienteInv, choferInv] = await Promise.all([
    getClienteInvitacionEstado(token),
    getChoferInvitacionEstado(token),
  ]);
  const inv = clienteInv ?? choferInv;

  return (
    <AccesoShell>
      {inv?.estado === "valida" && inv.kind === "cliente" ? (
        <InvitacionRegistroForm
          token={inv.token}
          clienteNombre={inv.clienteNombre}
          logisticaNombre={inv.logisticaNombre}
          venceLabel={formatVence(inv.expiresAt)}
        />
      ) : inv?.estado === "valida" && inv.kind === "chofer" ? (
        <InvitacionChoferRegistroForm
          token={inv.token}
          choferNombre={inv.choferNombre}
          logisticaNombre={inv.logisticaNombre}
          venceLabel={formatVence(inv.expiresAt)}
        />
      ) : (
        <EstadoInvitacion inv={inv} />
      )}
    </AccesoShell>
  );
}
