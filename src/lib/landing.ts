import { BRAND } from "@/lib/brand";

const whatsappRaw =
  process.env.NEXT_PUBLIC_LANDING_WHATSAPP?.replace(/\D/g, "") ||
  "5491100000000";

const accessMessage = encodeURIComponent(
  "Hola, quiero solicitar una demo de tukit.app y conocer cómo funciona.",
);

const supportMessage = encodeURIComponent(
  "Hola, tengo una consulta sobre tukit.app.",
);

export type IntegrationStatus =
  | "disponible"
  | "beta_privada"
  | "proximamente";

export const INTEGRATION_STATUS_LABEL: Record<IntegrationStatus, string> = {
  disponible: "Disponible",
  beta_privada: "Beta privada",
  proximamente: "Próximamente",
};

/** Estados editables de cada integración — cambiar acá. */
export const INTEGRATION_STATUSES = {
  tiendanube: "beta_privada" as IntegrationStatus,
  mercadolibre: "beta_privada" as IntegrationStatus,
  manual: "disponible" as IntegrationStatus,
};

export type LandingFeaturePreview =
  | "ops"
  | "routes"
  | "asignacion"
  | "chofer"
  | "tracking"
  | "liquidacion"
  | "etiquetas";

export const LANDING = {
  brand: BRAND.name,
  domain: BRAND.domain,
  displayName: BRAND.displayName,
  loginUrl: "/login",
  email:
    process.env.NEXT_PUBLIC_LANDING_EMAIL?.trim() || "hola@tukit.app",
  whatsappNumber: whatsappRaw,
  whatsappUrl: `https://wa.me/${whatsappRaw}?text=${accessMessage}`,
  supportWhatsappUrl: `https://wa.me/${whatsappRaw}?text=${supportMessage}`,
  contactUrl: "/contacto",
  privacyUrl: "/privacidad",
  termsUrl: "/terminos",
  /** Fecha visible en páginas legales (actualizar al publicar cambios). */
  legalUpdatedAt: "2 de agosto de 2026",
  ctaPrimary: "Solicitar acceso",
  ctaDemo: "Solicitar una demo",
  ctaSecondary: "Ver cómo funciona",
  ctaSecondaryHref: "/demo",
  hero: {
    eyebrow: "Software de entregas para operadores y e-commerce.",
    titleLine1: "Dejá Excel y WhatsApp.",
    titleAccent: "Tu logística, bajo control.",
    description:
      "Importá pedidos, armá rutas, asigná choferes, seguí cada entrega y liquidá desde un solo lugar. Menos tareas manuales, más control de tu operación.",
    trustLine: "Implementación acompañada",
  },
  featuresIntro: {
    eyebrow: "PRODUCTO",
    title: "Todo tu reparto,",
    titleAccent: "conectado de punta a punta.",
    description:
      "Ingresá pedidos, armá rutas, asigná choferes, seguí cada entrega y cerrá liquidaciones sin saltar entre herramientas.",
  },
  seo: {
    title: "tukit.app — Software de rutas y entregas para e-commerce",
    description:
      "Gestioná pedidos, rutas, territorios, choferes, tracking en vivo y liquidaciones. Integraciones con Tiendanube y Mercado Libre.",
  },
} as const;

export const LANDING_FEATURES = [
  {
    id: "ops",
    preview: "ops" as LandingFeaturePreview,
    title: "Ordená los envíos del día",
    body: "Importá desde Excel, una foto o carga manual. Revisá estados, detectá demoras y dejá cada envío listo para asignar.",
  },
  {
    id: "routes",
    preview: "routes" as LandingFeaturePreview,
    title: "Seguí cada ruta en tiempo real",
    body: "Asigná recorridos, controlá el avance de cada chofer y detectá qué entregas siguen pendientes. Cuando necesitás más detalle, abrí toda la operación en el mapa.",
  },
  {
    id: "asignacion",
    preview: "asignacion" as LandingFeaturePreview,
    eyebrow: "03 · ASIGNACIÓN AUTOMÁTICA",
    title: "Cada envío, al chofer correcto",
    body: "Definí tus zonas de reparto y Tukit asigna automáticamente cada envío. Si las zonas se superponen, equilibra la carga para que ningún chofer quede saturado.",
  },
  {
    id: "chofer",
    preview: "chofer" as LandingFeaturePreview,
    title: "La jornada del chofer,",
    titleLine2: "en el teléfono",
    body: "El chofer consulta sus paradas, navega y registra cada entrega con QR, foto y DNI. Incluso sin señal: los cambios se guardan y sincronizan al recuperar la conexión.",
  },
  {
    id: "tracking",
    preview: "tracking" as LandingFeaturePreview,
    eyebrow: "05 · SEGUIMIENTO AL CLIENTE",
    title: "El cliente sabe cuándo llega su pedido",
    body: "Desde el mismo link consulta cuántos envíos faltan antes del suyo y recibe avisos por WhatsApp y email. Sin registro y sin exponer la ruta completa.",
  },
  {
    id: "liquidacion",
    preview: "liquidacion" as LandingFeaturePreview,
    title: "Liquidaciones y portal cliente",
    body: "Cobrás tiendas y pagás choferes con tarifas por cordón. El cliente ve envíos, facturación y PDF desde su portal.",
  },
  {
    id: "etiquetas",
    preview: "etiquetas" as LandingFeaturePreview,
    roadmap: true,
    eyebrow: "PRÓXIMAMENTE",
    title: "Etiquetas listas para cada despacho",
    body: "Estamos preparando la generación de etiquetas con código de barras y QR, listas para imprimir y escanear durante la preparación y la entrega.",
    bodySecondary:
      "Menos errores al preparar paquetes y más velocidad en cada salida.",
  },
] as const;

export const LANDING_SUPPORT = {
  eyebrow: "Soporte",
  title: "Soporte que realmente ayuda.",
  description:
    "Un equipo real atiende tu consulta. Sin bots, sin tickets eternos. Escribís por WhatsApp y resolvemos.",
  cta: "Escribir por WhatsApp",
  points: [
    {
      title: "Directo por WhatsApp",
      body: "Sin formularios. Escribís igual que a un compañero de trabajo.",
    },
    {
      title: "Implementación acompañada",
      body: "Te ayudamos a configurar canales, territorios, choferes y el flujo del día a día.",
    },
    {
      title: "Respuesta humana",
      body: "Hablamos el idioma de la operación. Entendemos rutas, paradas y demoras.",
    },
    {
      title: "Equipo en Argentina",
      body: "Horario local y contexto real de operadores y e-commerce del país.",
    },
  ],
} as const;

export const LANDING_PAIN = {
  eyebrow: "El costo oculto",
  title: "¿Cuánto tiempo perdés coordinando entregas?",
  description:
    "Excel, chats de WhatsApp, llamados del cliente y planillas de liquidación. Eso no es operar: es apagar incendios.",
  before: [
    "Pedidos repartidos entre planillas, fotos y mensajes",
    "Choferes preguntando qué sigue por chat",
    "Sin mapa claro de quién cubre cada zona",
    "Clientes llamando por el estado del envío",
    "Liquidaciones armadas a mano al cierre",
  ],
  after: [
    "Altas por Excel, foto o carga manual en un solo panel",
    "Ruta del día en el celular, con QR y offline",
    "Territorios y asignación automática",
    "Tracking + WhatsApp/email que cortan consultas",
    "Liquidaciones y portal cliente sin planilla improvisada",
  ],
} as const;

export const LANDING_FAQ = [
  {
    q: "¿El chofer necesita instalar una aplicación?",
    a: "Puede operar desde el navegador del celular: paradas, QR, evidencia y modo offline. En muchos dispositivos se agrega a la pantalla de inicio. También hay una app nativa (shell) para quien la prefiera.",
  },
  {
    q: "¿Cómo cargo los pedidos?",
    a: "Por integración (Tiendanube u otras), Excel/CSV, desde una foto o captura de pantalla, o carga manual.",
  },
  {
    q: "¿Puedo asignar por zona geográfica?",
    a: "Sí. Definís territorios con polígonos, asociás choferes y podés asignar en automático según la zona.",
  },
  {
    q: "¿El cliente necesita registrarse para seguir su pedido?",
    a: "No. Recibe un enlace de seguimiento y puede ver el estado. Además puede haber avisos por WhatsApp y email.",
  },
  {
    q: "¿Incluye liquidaciones y portal cliente?",
    a: "Sí. Liquidás choferes y clientes con tarifas y das portal con facturación y PDF. Las etiquetas con barcode y QR están en el roadmap.",
  },
  {
    q: "¿Cómo contrato Tukit?",
    a: "Escribinos para conocer tu operación, definir la configuración necesaria y coordinar la puesta en marcha.",
  },
  {
    q: "¿Cómo se calcula el precio?",
    a: "El servicio se calcula según el volumen de paquetes gestionados y las necesidades de la operación. Te enviamos una propuesta antes de comenzar.",
  },
  {
    q: "¿Puedo solicitar una demostración?",
    a: "Sí. Coordinamos una demostración para mostrarte cómo Tukit se adapta al flujo de tu operación.",
  },
] as const;

export const LANDING_OFFER_POINTS = [
  "Demo enfocada en tu flujo actual.",
  "Propuesta según el volumen de paquetes.",
  "Puesta en marcha acompañada.",
  "Soporte humano por WhatsApp.",
] as const;

/** Usado por product-showcase (páginas satélite / legado). */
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
