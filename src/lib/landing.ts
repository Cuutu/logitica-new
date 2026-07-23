import { BRAND } from "@/lib/brand";

const whatsappRaw =
  process.env.NEXT_PUBLIC_LANDING_WHATSAPP?.replace(/\D/g, "") ||
  "5491100000000";

const accessMessage = encodeURIComponent(
  "Hola, quiero solicitar acceso a tukit.app y conocer cómo funciona.",
);

export type IntegrationStatus =
  | "disponible"
  | "acceso_anticipado"
  | "proximamente";

export const INTEGRATION_STATUS_LABEL: Record<IntegrationStatus, string> = {
  disponible: "Disponible",
  acceso_anticipado: "Acceso anticipado",
  proximamente: "Próximamente",
};

/** Estados editables de cada integración — cambiar acá. */
export const INTEGRATION_STATUSES = {
  tiendanube: "disponible" as IntegrationStatus,
  mercadolibre: "acceso_anticipado" as IntegrationStatus,
  manual: "disponible" as IntegrationStatus,
};

export const LANDING = {
  brand: BRAND.name,
  domain: BRAND.domain,
  displayName: BRAND.displayName,
  loginUrl: "/login",
  offerMonths: 2,
  email:
    process.env.NEXT_PUBLIC_LANDING_EMAIL?.trim() || "hola@tukit.app",
  whatsappNumber: whatsappRaw,
  whatsappUrl: `https://wa.me/${whatsappRaw}?text=${accessMessage}`,
  contactUrl: "/contacto",
  privacyUrl: "/privacidad",
  termsUrl: "/terminos",
  /** Texto editable si el cupo es limitado. Vacío = no mostrar. */
  earlyAccessNote:
    "Disponible para los primeros operadores que se sumen al acceso anticipado.",
  ctaPrimary: "Solicitar acceso gratis",
  ctaSecondary: "Ver cómo funciona",
  ctaSecondaryHref: "#como-funciona",
  trustLine: "2 meses sin cargo · Sin tarjeta · Implementación acompañada",
  audienceLine:
    "Para tiendas y operadores que gestionan entregas con flota propia o repartidores tercerizados.",
  audienceAlt:
    "Hecho para negocios que todavía coordinan pedidos, rutas y choferes entre Excel, WhatsApp y distintas plataformas.",
  hero: {
    eyebrow: "La operación de tus entregas, en un solo lugar.",
    titleLine1: "Tu logística.",
    titleAccent: "Bajo control.",
    description:
      "Importá pedidos, armá rutas, asigná choferes y compartí el seguimiento con tus clientes, sin depender de Excel ni mensajes sueltos.",
  },
  seo: {
    title: "tukit.app — Software de rutas y entregas para e-commerce",
    description:
      "Gestioná pedidos, rutas, choferes y seguimiento de entregas desde un solo lugar. Integraciones con Tiendanube y Mercado Libre.",
  },
} as const;

export const LANDING_FAQ = [
  {
    q: "¿El chofer necesita instalar una aplicación?",
    a: "El chofer opera desde el navegador del celular con una experiencia pensada para la calle. En muchos dispositivos se puede agregar a la pantalla de inicio como una app.",
  },
  {
    q: "¿Puedo usar tukit.app sin Tiendanube o Mercado Libre?",
    a: "Sí. También podés cargar tus envíos manualmente o mediante archivos compatibles.",
  },
  {
    q: "¿El cliente necesita registrarse para seguir su pedido?",
    a: "No. El cliente recibe un enlace de seguimiento y puede consultar el estado de su entrega.",
  },
  {
    q: "¿Puedo trabajar con varios choferes?",
    a: "Sí. Podés organizar y asignar entregas según tu operación.",
  },
  {
    q: "¿Qué incluye el acceso gratuito?",
    a: "Incluye 2 meses de acceso sin cargo y acompañamiento durante la implementación.",
  },
  {
    q: "¿Tengo que ingresar una tarjeta?",
    a: "No. El acceso anticipado no requiere tarjeta de crédito.",
  },
  {
    q: "¿Qué ocurre después de los dos meses?",
    a: "Antes de que finalice el período te informaremos las opciones disponibles. Vos decidís si querés continuar.",
  },
  {
    q: "¿Funciona en todo el país?",
    a: "El sistema puede utilizarse desde cualquier lugar. La disponibilidad de determinadas integraciones puede depender del canal utilizado.",
  },
] as const;

export const LANDING_OFFER_POINTS = [
  "Sin tarjeta de crédito.",
  "Acceso a todas las funciones disponibles.",
  "Acompañamiento durante la implementación.",
  "Sin compromiso de permanencia.",
  "Al finalizar el período, decidís si querés continuar.",
] as const;

export const PRODUCT_SHOTS = [
  {
    id: "ops",
    title: "Panel de operaciones",
    body: "Controlá todos los envíos del día, sus estados, responsables y posibles demoras desde una sola pantalla.",
  },
  {
    id: "routes",
    title: "Rutas y choferes",
    body: "Armá recorridos, asigná repartidores y mantené organizada cada parada.",
  },
  {
    id: "tracking",
    title: "Seguimiento del cliente",
    body: "Compartí un enlace de seguimiento con la identidad de tu negocio y reducí las consultas por WhatsApp.",
  },
] as const;

export function siteUrl() {
  return (
    process.env.AUTH_URL?.replace(/\/$/, "") ||
    `https://${LANDING.domain}`
  );
}
