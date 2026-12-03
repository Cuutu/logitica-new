import { appUrl } from "@/lib/email/config";
import { LANDING } from "@/lib/landing";

export type GuiaKitSlug =
  | "primer-ingreso"
  | "cargar-envios"
  | "importar-csv"
  | "chofer-y-ruta"
  | "despues-primera-entrega";

export type GuiaPaso = {
  texto: string;
  /** Título opcional (bloque de ayuda / callout) */
  titulo?: string;
  /** Path público bajo /ayuda/... */
  imagen?: string;
  caption?: string;
  /** Confirmación corta debajo del texto */
  confirmacion?: string;
  /** CTA secundaria del paso (ej. soporte) */
  ctaLabel?: string;
  ctaHref?: string;
};

export type GuiaKit = {
  slug: GuiaKitSlug;
  titulo: string;
  resumen: string;
  minutos: number;
  /** Miniatura en índice /ayuda */
  cover?: string;
  /** object-position CSS para la miniatura (ej. "top", "center right") */
  coverObjectPosition?: string;
  pasos: GuiaPaso[];
  ctaLabel: string;
  ctaHref: string;
};

/** Canal de soporte público (WhatsApp landing). */
export const AYUDA_SOPORTE_URL = LANDING.supportWhatsappUrl;

export function labelCapturas(cantidad: number): string {
  return cantidad === 1 ? "1 captura" : `${cantidad} capturas`;
}

/**
 * Cada captura aparece en una sola guía (sin repetir entre páginas).
 */
export const GUIAS_KIT: GuiaKit[] = [
  {
    slug: "primer-ingreso",
    titulo: "Primer ingreso a TUKIT",
    resumen: "Entrá con el usuario que te dimos y conocé el panel.",
    minutos: 2,
    cover: "/ayuda/login-2.png",
    coverObjectPosition: "right top",
    pasos: [
      {
        texto: "Entrá a tukit.app y tocá Ingresar, arriba a la derecha.",
        imagen: "/ayuda/login-1.png",
        caption: "Landing → botón Ingresar",
      },
      {
        texto:
          "Ingresá el email o usuario y la contraseña que te compartimos. Después tocá Ingresar.",
        imagen: "/ayuda/login-2.png",
        caption: "Pantalla de acceso de operadores",
      },
      {
        titulo: "¿No podés ingresar?",
        texto:
          "Contactá al equipo TUKIT para solicitar el restablecimiento de tu clave.",
        ctaLabel: "Contactar soporte",
        ctaHref: AYUDA_SOPORTE_URL,
      },
      {
        texto:
          "Al ingresar vas a ver el Inicio del panel con el nombre de tu logística. Desde ahí podés crear clientes, cargar envíos y administrar choferes.",
        confirmacion: "Si ves el panel de inicio, tu acceso está listo.",
      },
    ],
    ctaLabel: "Ir al login",
    ctaHref: "/login",
  },
  {
    slug: "cargar-envios",
    titulo: "Cliente y primer envío",
    resumen:
      "Creá tu primer cliente y cargá el primer paquete de forma manual, con Excel o desde una captura.",
    minutos: 6,
    cover: "/ayuda/alta-envios-1.png",
    coverObjectPosition: "left top",
    pasos: [
      {
        texto: "Desde Inicio, entrá a Clientes en el menú lateral.",
        imagen: "/ayuda/alta-cliente-1.png",
        caption: "Menú → Clientes",
      },
      {
        texto: "Tocá + Nuevo cliente.",
        imagen: "/ayuda/alta-cliente-2.png",
        caption: "Listado de clientes",
      },
      {
        texto:
          "Completá el nombre (obligatorio), teléfono si querés, y Creá y generar link.",
        imagen: "/ayuda/alta-cliente-3.png",
        caption: "Modal Nuevo cliente",
      },
      {
        texto:
          "Volvé a Inicio y tocá Nuevo envío (también podés usar Excel o Captura).",
        imagen: "/ayuda/alta-envios-1.png",
        caption: "Accesos rápidos para cargar pedidos",
      },
      {
        texto:
          "Confirmá que el envío aparece en Envíos, idealmente en No asignado.",
        imagen: "/ayuda/alta-envios-3.png",
        caption: "Listado con envíos pendientes",
      },
    ],
    ctaLabel: "Ir a envíos",
    ctaHref: "/admin/envios",
  },
  {
    slug: "importar-csv",
    titulo: "Importar envíos con CSV / Excel",
    resumen: "Usá la plantilla oficial y el importador para cargar varios pedidos.",
    minutos: 4,
    cover: "/ayuda/alta-envios-2.png",
    coverObjectPosition: "center top",
    pasos: [
      {
        texto:
          "Descargá la plantilla (6 ejemplos). Columnas: destinatario, telefono, email, direccion, cliente, ventana_desde, ventana_hasta. Obligatorios: destinatario + dirección.",
      },
      {
        texto:
          "Reemplazá las filas de ejemplo con tus pedidos. Teléfono con guiones (11-5555-1001). Ventanas en formato HH:MM o dejálas vacías.",
      },
      {
        texto:
          "En Inicio o Envíos abrí Nuevo envío y elegí Importar Excel. Subí el archivo y revisá filas con error.",
        imagen: "/ayuda/alta-envios-2.png",
        caption: "Opción Importar Excel",
      },
      {
        texto:
          "Cuando termine, los pedidos aparecen en Envíos. El nombre de cliente debe coincidir con uno ya creado (o Particular).",
      },
    ],
    ctaLabel: "Descargar plantilla",
    ctaHref: "/ayuda/plantilla-envios.csv",
  },
  {
    slug: "chofer-y-ruta",
    titulo: "Chofer, asignación y salir a ruta",
    resumen:
      "Invitá un chofer, asigná paradas y despachá la ruta desde la app del chofer.",
    minutos: 8,
    cover: "/ayuda/inicio-ruta-1.png",
    coverObjectPosition: "top",
    pasos: [
      {
        texto: "Entrá a Choferes desde el menú.",
        imagen: "/ayuda/alta-chofer-1.png",
        caption: "Menú → Choferes",
      },
      {
        texto: "Tocá + Nuevo chofer.",
        imagen: "/ayuda/alta-chofer-2.png",
        caption: "Listado de choferes",
      },
      {
        texto:
          "Completá el nombre y Creá y generar link. El chofer elige email y contraseña.",
        imagen: "/ayuda/alta-chofer-3.png",
        caption: "Modal Nuevo chofer",
      },
      {
        texto: "En Envíos, ubicá los pedidos en No asignado.",
        imagen: "/ayuda/asignacion-envio-1.png",
        caption: "Envíos pendientes de asignar",
      },
      {
        texto: "Asigná un chofer al envío.",
        imagen: "/ayuda/asignacion-envio-2.png",
        caption: "Modal Asignar chofer",
      },
      {
        texto:
          "Confirmá que el estado pasó de No asignado al nombre del chofer.",
        imagen: "/ayuda/asignacion-envio-3.png",
        caption: "Antes / después de asignar",
      },
      {
        texto:
          "En la app del chofer, tocá Salir a ruta. Eso pone la ruta En curso.",
        imagen: "/ayuda/inicio-ruta-1.png",
        caption: "App chofer → Salir a ruta",
      },
      {
        texto:
          "En el panel Inicio vas a ver al chofer En curso y envíos En camino.",
        imagen: "/ayuda/asignacion-envio-4.png",
        caption: "Inicio con ruta en curso",
      },
    ],
    ctaLabel: "Ir a asignación",
    ctaHref: "/admin/asignacion",
  },
  {
    slug: "despues-primera-entrega",
    titulo: "Primera entrega y siguiente lote",
    resumen:
      "Completá la entrega desde la app y volvé a cargar pedidos para consolidar.",
    minutos: 4,
    cover: "/ayuda/inicio-ruta-3.png",
    coverObjectPosition: "top",
    pasos: [
      {
        texto:
          "En la app del chofer, con la ruta en recorrido, abrí la parada actual.",
        imagen: "/ayuda/inicio-ruta-2.png",
        caption: "Parada en camino",
      },
      {
        texto:
          "Tocá Entregar con documento y confirmá. El progreso de la jornada debería avanzar.",
        imagen: "/ayuda/inicio-ruta-3.png",
        caption: "Entregar con documento",
      },
      {
        texto:
          "En el panel, en Inicio, vas a ver entregas del día. Para consolidar, cargá un nuevo lote (aunque sea chico) y volvé a asignar como antes.",
      },
      {
        texto:
          "Si necesitás una mano, escribinos y lo vemos juntos en 15 minutos.",
      },
    ],
    ctaLabel: "Ir al inicio",
    ctaHref: "/admin/inicio",
  },
];

export function guiaBySlug(slug: string): GuiaKit | undefined {
  return GUIAS_KIT.find((g) => g.slug === slug);
}

/** Siguiente guía del kit (orden de activación). null = última. */
export function siguienteGuia(slug: string): GuiaKit | null {
  const i = GUIAS_KIT.findIndex((g) => g.slug === slug);
  if (i < 0 || i >= GUIAS_KIT.length - 1) return null;
  return GUIAS_KIT[i + 1] ?? null;
}

export function kitBaseUrl(): string {
  return `${appUrl()}/ayuda`;
}

export function guiaUrl(slug: GuiaKitSlug): string {
  return `${kitBaseUrl()}/${slug}`;
}

export function plantillaCsvUrl(): string {
  return `${appUrl()}/ayuda/plantilla-envios.csv`;
}

export function loginUrl(): string {
  return `${appUrl()}/login`;
}

/** Guía principal asociada a cada regla de automatización. */
export function guiaParaRegla(regla: string): GuiaKitSlug {
  switch (regla) {
    case "SIN_LOGIN":
      return "primer-ingreso";
    case "SIN_PRIMER_PAQUETE":
      return "cargar-envios";
    case "CSV_ERROR":
      return "importar-csv";
    case "SIN_CHOFER_O_RUTA":
      return "chofer-y-ruta";
    case "PRIMERA_ENTREGA":
    case "SIN_REOPERAR":
    case "ACTIVO_INACTIVO":
      return "despues-primera-entrega";
    default:
      return "primer-ingreso";
  }
}

export function enlaceAbsolutoParaRegla(regla: string): string {
  return guiaUrl(guiaParaRegla(regla));
}

/** WhatsApp sin número: abre chat y el equipo elige el contacto. */
export function whatsappShareUrl(mensaje: string): string {
  return `https://wa.me/?text=${encodeURIComponent(mensaje)}`;
}

export const PLANTILLA_CSV_HEADERS = [
  "destinatario",
  "telefono",
  "email",
  "direccion",
  "cliente",
  "ventana_desde",
  "ventana_hasta",
] as const;

/**
 * Filas de ejemplo reales (AR).
 * - Sin caracteres raros / comillas tipográficas
 * - Teléfonos con guiones para que Excel no los convierta a número
 * - Varios casos: con ventana, sin ventana, sin email, particular
 */
export const PLANTILLA_CSV_EJEMPLO: string[][] = [
  [
    "Ana Lopez",
    "11-5555-1001",
    "ana.lopez@ejemplo.com",
    "Av. Santa Fe 2450 4B, CABA",
    "Tienda Norte",
    "10:00",
    "14:00",
  ],
  [
    "Carlos Ruiz",
    "11-5555-1002",
    "carlos.ruiz@ejemplo.com",
    "Calle Mitre 850, Vicente Lopez, Buenos Aires",
    "Tienda Norte",
    "14:00",
    "18:00",
  ],
  [
    "Lucia Fernandez",
    "11-5555-1003",
    "",
    "Av. Rivadavia 5200, Caballito, CABA",
    "Tienda Norte",
    "09:00",
    "13:00",
  ],
  [
    "Martin Soto",
    "11-5555-1004",
    "martin.soto@ejemplo.com",
    "Thames 1200, Palermo, CABA",
    "ClienteDemo",
    "",
    "",
  ],
  [
    "Sofia Blanco",
    "11-5555-1005",
    "sofia.blanco@ejemplo.com",
    "Defensa 980 PB, San Telmo, CABA",
    "Particular",
    "16:00",
    "20:00",
  ],
  [
    "Diego Castro",
    "11-5555-1006",
    "",
    "Av. Libertador 3500, Olivos, Buenos Aires",
    "ClienteDemo",
    "11:00",
    "15:00",
  ],
];

/**
 * Plantilla CSV lista para Excel Argentina:
 * BOM UTF-8 + sep=; + CRLF + separador ;
 */
export function buildPlantillaEnviosCsv(): string {
  const BOM = "\uFEFF";
  const DELIMITER = ";";
  const NEWLINE = "\r\n";

  const escape = (value: string) => {
    if (
      value.includes(DELIMITER) ||
      value.includes('"') ||
      value.includes("\n") ||
      value.includes("\r")
    ) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const header = PLANTILLA_CSV_HEADERS.map(escape).join(DELIMITER);
  const lines = PLANTILLA_CSV_EJEMPLO.map((row) =>
    row.map((cell) => escape(cell)).join(DELIMITER),
  );

  // sep=; ayuda a Excel a abrir con columnas correctas en locale AR
  return [BOM + "sep=;", header, ...lines].join(NEWLINE) + NEWLINE;
}
