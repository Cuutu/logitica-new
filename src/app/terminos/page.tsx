import type { Metadata } from "next";
import {
  MarketingShell,
  MarketingPageHeader,
  LegalDoc,
} from "@/components/landing/marketing-shell";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: `Términos y condiciones de uso de ${LANDING.displayName}.`,
  alternates: { canonical: "/terminos" },
};

export default function TerminosPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Legal"
        title="Términos y condiciones"
        description="Última actualización: [COMPLETAR FECHA]."
      />
      <LegalDoc>
        <p>
          Estos términos regulan el uso de {LANDING.displayName}. Al solicitar
          acceso o utilizar el servicio, aceptás estas condiciones.
        </p>

        <h2>1. El servicio</h2>
        <p>
          tukit.app es un software para gestionar pedidos, rutas, choferes y
          seguimiento de entregas. Las funciones disponibles pueden variar
          según el plan, el acceso anticipado y las integraciones habilitadas.
        </p>

        <h2>2. Acceso anticipado</h2>
        <p>
          El acceso anticipado puede incluir {LANDING.offerMonths} meses sin
          cargo, sin tarjeta y con acompañamiento de implementación. No implica
          compromiso de permanencia. Al finalizar el período, te informaremos
          las opciones disponibles.
        </p>

        <h2>3. Cuentas y uso</h2>
        <ul>
          <li>Sos responsable de la información que cargás en la plataforma.</li>
          <li>
            No debés usar el servicio para actividades ilícitas o abusivas.
          </li>
          <li>
            Debés mantener la confidencialidad de tus credenciales de acceso.
          </li>
        </ul>

        <h2>4. Datos de clientes finales</h2>
        <p>
          Cuando cargás datos de destinatarios, actuás como responsable de esa
          información frente a tus clientes. tukit procesa esos datos para
          prestar el servicio según la Política de privacidad.
        </p>

        <h2>5. Disponibilidad</h2>
        <p>
          Trabajamos para mantener el servicio operativo, pero no garantizamos
          disponibilidad ininterrumpida. Pueden existir mantenimientos o
          interrupciones.
        </p>

        <h2>6. Limitación</h2>
        <p>
          En la máxima medida permitida por la ley aplicable, tukit no será
          responsable por daños indirectos derivados del uso del servicio.{" "}
          <strong>[COMPLETAR cláusula legal definitiva]</strong>
        </p>

        <h2>7. Contacto</h2>
        <p>
          Consultas:{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a> ·{" "}
          <a href={LANDING.whatsappUrl} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
        </p>

        <p className="text-white/35">
          Titular: <strong>[COMPLETAR: razón social / CUIT]</strong> · Domicilio:{" "}
          <strong>[COMPLETAR]</strong>
        </p>
      </LegalDoc>
    </MarketingShell>
  );
}
