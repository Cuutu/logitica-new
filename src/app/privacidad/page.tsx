import type { Metadata } from "next";
import {
  MarketingShell,
  MarketingPageHeader,
  LegalDoc,
} from "@/components/landing/marketing-shell";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: `Política de privacidad de ${LANDING.displayName}.`,
  alternates: { canonical: "/privacidad" },
};

export default function PrivacidadPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Legal"
        title="Política de privacidad"
        description="Última actualización: [COMPLETAR FECHA]."
      />
      <LegalDoc>
        <p>
          Esta política describe cómo {LANDING.displayName} (&quot;tukit&quot;,
          &quot;nosotros&quot;) trata datos personales en el marco del servicio
          de gestión de envíos, rutas y seguimiento.
        </p>

        <h2>1. Responsable</h2>
        <p>
          <strong>[COMPLETAR: razón social / titular]</strong>
          <br />
          Email de contacto:{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a>
          <br />
          Domicilio: <strong>[COMPLETAR: domicilio fiscal]</strong>
        </p>

        <h2>2. Datos que tratamos</h2>
        <ul>
          <li>Datos de cuenta y operadores (nombre, email, rol).</li>
          <li>
            Datos operativos de envíos (destinatario, dirección, teléfono,
            estado).
          </li>
          <li>
            Datos técnicos de uso (logs, dispositivo, IP) necesarios para
            seguridad y soporte.
          </li>
          <li>
            Datos de contacto comercial enviados por formularios o WhatsApp.
          </li>
        </ul>

        <h2>3. Finalidades</h2>
        <ul>
          <li>Prestar y mejorar el servicio de logística.</li>
          <li>Gestionar accesos, soporte e implementación.</li>
          <li>Cumplir obligaciones legales aplicables.</li>
          <li>Comunicaciones relacionadas con el servicio.</li>
        </ul>

        <h2>4. Base y conservación</h2>
        <p>
          Tratamos datos para ejecutar el contrato de servicio y, cuando
          corresponde, con consentimiento o interés legítimo. Conservamos la
          información mientras dure la relación comercial y los plazos legales
          aplicables. <strong>[COMPLETAR plazos específicos]</strong>
        </p>

        <h2>5. Encargados y terceros</h2>
        <p>
          Podemos usar proveedores de infraestructura, email y mensajería para
          operar el producto. No vendemos datos personales.
        </p>

        <h2>6. Derechos</h2>
        <p>
          Podés solicitar acceso, rectificación, actualización o eliminación de
          tus datos escribiendo a{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a>.
        </p>

        <h2>7. Cambios</h2>
        <p>
          Podemos actualizar esta política. Publicaremos la versión vigente en
          esta página.
        </p>
      </LegalDoc>
    </MarketingShell>
  );
}
