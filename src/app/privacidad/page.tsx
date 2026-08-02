import type { Metadata } from "next";
import {
  MarketingShell,
  MarketingPageHeader,
  LegalDoc,
} from "@/components/landing/marketing-shell";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Política de privacidad",
  description: `Cómo ${LANDING.displayName} trata datos personales de operadores, clientes y destinatarios.`,
  alternates: { canonical: "/privacidad" },
  openGraph: {
    title: `Política de privacidad · ${LANDING.displayName}`,
    description:
      "Tratamiento de datos personales en el servicio de gestión de envíos, rutas y seguimiento.",
  },
};

export default function PrivacidadPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Legal"
        title="Política de privacidad"
        description={`Última actualización: ${LANDING.legalUpdatedAt}.`}
      />
      <LegalDoc>
        <p>
          Esta política describe cómo {LANDING.displayName} (&quot;tukit&quot;,
          &quot;nosotros&quot;) trata datos personales al prestar el servicio
          de gestión de envíos, rutas, choferes y seguimiento. Se aplica a
          operadores, usuarios de cuenta, contactos comerciales y, cuando
          corresponde, a datos de destinatarios cargados por el cliente.
        </p>

        <h2>1. Responsable del tratamiento</h2>
        <p>
          El servicio es operado bajo la marca {LANDING.displayName}. Para
          ejercer derechos o formular consultas sobre privacidad, escribinos a{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a> o por{" "}
          <a
            href={LANDING.supportWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          . A pedido, informamos la identificación formal del titular del
          servicio y el domicilio de contacto.
        </p>

        <h2>2. Datos que tratamos</h2>
        <ul>
          <li>
            Datos de cuenta y operadores: nombre, email, rol y credenciales de
            acceso.
          </li>
          <li>
            Datos operativos de envíos: destinatario, dirección, teléfono,
            referencias de entrega, estado y evidencias asociadas al reparto.
          </li>
          <li>
            Datos de clientes comerciales (tiendas / cuentas): identificación,
            facturación y configuración operativa.
          </li>
          <li>
            Datos técnicos de uso: registros de sistema, dispositivo, IP y
            eventos necesarios para seguridad, soporte y operación.
          </li>
          <li>
            Datos de contacto comercial enviados por formulario, email o
            WhatsApp.
          </li>
        </ul>

        <h2>3. Finalidades</h2>
        <ul>
          <li>Prestar, mantener y mejorar el servicio de logística.</li>
          <li>
            Gestionar accesos, soporte, implementación y comunicaciones del
            servicio.
          </li>
          <li>
            Permitir seguimiento de pedidos y notificaciones acordadas con el
            cliente.
          </li>
          <li>Cumplir obligaciones legales aplicables.</li>
          <li>
            Responder consultas comerciales, incluyendo solicitudes de
            demostración.
          </li>
        </ul>

        <h2>4. Base y conservación</h2>
        <p>
          Tratamos datos para ejecutar el contrato de servicio y, cuando
          corresponde, con consentimiento o interés legítimo (seguridad,
          mejora del producto y respuesta a consultas). Conservamos la
          información mientras dure la relación comercial y durante los plazos
          legales o de defensa de derechos que resulten aplicables. Cuando el
          cliente deja de usar el servicio, podemos conservar respaldos por un
          período razonable de seguridad y auditoría antes de su eliminación o
          anonimización.
        </p>

        <h2>5. Encargados y terceros</h2>
        <p>
          Podemos usar proveedores de infraestructura, almacenamiento, email,
          mensajería y analytics técnicos para operar el producto. Esos
          proveedores solo tratan datos en la medida necesaria para prestar sus
          servicios. No vendemos datos personales.
        </p>
        <p>
          Si el cliente conecta integraciones (por ejemplo canales de e-commerce
          en beta privada), el intercambio de datos se limita al alcance
          habilitado y a la configuración de su cuenta.
        </p>

        <h2>6. Responsabilidad del cliente</h2>
        <p>
          Cuando cargás datos de destinatarios u otros terceros, actuás como
          responsable frente a esas personas. Debés contar con base legítima
          para compartirlos con tukit y usar el servicio conforme a la ley
          aplicable.
        </p>

        <h2>7. Derechos</h2>
        <p>
          Podés solicitar acceso, rectificación, actualización o eliminación de
          tus datos, así como formular consultas sobre el tratamiento,
          escribiendo a{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a>. Responderemos
          en un plazo razonable según la normativa aplicable.
        </p>

        <h2>8. Seguridad</h2>
        <p>
          Aplicamos medidas técnicas y organizativas razonables para proteger la
          información. Ningún sistema es 100% seguro: si detectás un incidente
          que involucre datos personales, avisanos de inmediato a{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a>.
        </p>

        <h2>9. Cambios</h2>
        <p>
          Podemos actualizar esta política. La versión vigente se publica en
          esta página con su fecha de actualización.
        </p>
      </LegalDoc>
    </MarketingShell>
  );
}
