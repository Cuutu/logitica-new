import type { Metadata } from "next";
import {
  MarketingShell,
  MarketingPageHeader,
  LegalDoc,
} from "@/components/landing/marketing-shell";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Términos y condiciones",
  description: `Condiciones de uso del servicio ${LANDING.displayName} para operadores y e-commerce.`,
  alternates: { canonical: "/terminos" },
  openGraph: {
    title: `Términos y condiciones · ${LANDING.displayName}`,
    description:
      "Condiciones de contratación y uso del software de envíos, rutas y entregas.",
  },
};

export default function TerminosPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Legal"
        title="Términos y condiciones"
        description={`Última actualización: ${LANDING.legalUpdatedAt}.`}
      />
      <LegalDoc>
        <p>
          Estos términos regulan el uso de {LANDING.displayName}. Al solicitar
          una demostración, contratar o utilizar el servicio, aceptás estas
          condiciones.
        </p>

        <h2>1. El servicio</h2>
        <p>
          tukit.app es un software para gestionar pedidos, rutas, choferes,
          seguimiento de entregas y liquidaciones. Las funciones disponibles
          pueden variar según el plan contratado, la configuración de la cuenta
          y el estado de cada integración. Algunas integraciones pueden
          encontrarse en beta privada y no forman parte del alcance público
          del producto hasta que se habiliten de forma expresa.
        </p>

        <h2>2. Contratación</h2>
        <p>
          El acceso al servicio se coordina de forma directa. El alcance, la
          configuración y las condiciones comerciales se definen según la
          operación y se confirman antes de comenzar. Solicitar una
          demostración no crea automáticamente una cuenta ni implica
          contratación.
        </p>
        <p>
          El precio se calcula según el volumen de paquetes gestionados y las
          necesidades de la operación. Te enviamos una propuesta antes de
          iniciar.
        </p>

        <h2>3. Cuentas y uso permitido</h2>
        <ul>
          <li>
            Sos responsable de la información que cargás en la plataforma y del
            uso que hagan tus operadores.
          </li>
          <li>
            No debés usar el servicio para actividades ilícitas, abusivas o que
            vulneren derechos de terceros.
          </li>
          <li>
            Debés mantener la confidencialidad de tus credenciales y notificar
            accesos no autorizados.
          </li>
          <li>
            No podés revender, sublicenciar ni copiar el producto fuera de lo
            acordado contractualmente.
          </li>
        </ul>

        <h2>4. Datos de clientes finales</h2>
        <p>
          Cuando cargás datos de destinatarios, actuás como responsable de esa
          información frente a tus clientes. tukit procesa esos datos para
          prestar el servicio según la{" "}
          <a href={LANDING.privacyUrl}>Política de privacidad</a>.
        </p>

        <h2>5. Disponibilidad y cambios</h2>
        <p>
          Trabajamos para mantener el servicio operativo, pero no garantizamos
          disponibilidad ininterrumpida. Pueden existir mantenimientos,
          interrupciones o mejoras. Podemos modificar funciones siempre que no
          alteren de forma sustancial el objeto principal del servicio
          contratado sin aviso razonable cuando corresponda.
        </p>

        <h2>6. Limitación de responsabilidad</h2>
        <p>
          En la máxima medida permitida por la ley aplicable, tukit no será
          responsable por daños indirectos, lucro cesante, pérdida de datos o
          interrupciones derivadas del uso del servicio, salvo dolo o culpa
          grave. La responsabilidad total, cuando corresponda, se limita a los
          importes efectivamente abonados por el servicio en los tres meses
          previos al hecho que origine el reclamo, salvo disposición legal
          imperativa en contrario.
        </p>

        <h2>7. Ley aplicable</h2>
        <p>
          Estos términos se interpretan según la legislación de la República
          Argentina. Cualquier disputa se someterá a los tribunales competentes
          de la Ciudad Autónoma de Buenos Aires, sin perjuicio de derechos
          irrenunciables del consumidor cuando resulten aplicables.
        </p>

        <h2>8. Contacto</h2>
        <p>
          Consultas sobre el servicio o estos términos:{" "}
          <a href={`mailto:${LANDING.email}`}>{LANDING.email}</a>
          {" · "}
          <a
            href={LANDING.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          {" · "}
          <a href={LANDING.contactUrl}>Formulario de contacto</a>.
        </p>
        <p>
          La identificación formal del titular del servicio y el domicilio de
          contacto se informan a pedido por los mismos canales.
        </p>
      </LegalDoc>
    </MarketingShell>
  );
}
