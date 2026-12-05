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

/** Plantilla de importación del panel de la logística (con columna cliente). */
export const PLANTILLA_CSV_PATH = "/ayuda/plantilla-envios.csv";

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
    ctaHref: PLANTILLA_CSV_PATH,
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
  return `${appUrl()}${PLANTILLA_CSV_PATH}`;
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
 * CSV listo para Excel Argentina:
 * BOM UTF-8 + sep=; + CRLF + separador ;
 */
export function buildPlantillaCsv(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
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

  const header = headers.map(escape).join(DELIMITER);
  const lines = rows.map((row) =>
    row.map((cell) => escape(cell)).join(DELIMITER),
  );

  // sep=; ayuda a Excel a abrir con columnas correctas en locale AR
  return [BOM + "sep=;", header, ...lines].join(NEWLINE) + NEWLINE;
}

/** Plantilla del panel de la log\u00EDstica (incluye columna cliente). */
export function buildPlantillaEnviosCsv(): string {
  return buildPlantillaCsv(PLANTILLA_CSV_HEADERS, PLANTILLA_CSV_EJEMPLO);
}

// ---------------------------------------------------------------------------
// Portal de la tienda (cliente de la log\u00EDstica)
// ---------------------------------------------------------------------------

/** Plantilla de importaci\u00F3n para el portal de la tienda (sin columna cliente). */
export const PLANTILLA_TIENDA_CSV_PATH = "/ayuda/plantilla-envios-tienda.csv";

export function plantillaTiendaCsvUrl(): string {
  return `${appUrl()}${PLANTILLA_TIENDA_CSV_PATH}`;
}

/**
 * Sin "cliente": todo lo que importa la tienda queda a su nombre. "pedido"
 * (opcional) evita cargar dos veces el mismo pedido; las ventanas "HH:MM" son
 * hora AR del día de carga.
 */
export const PLANTILLA_TIENDA_CSV_HEADERS = [
  "destinatario",
  "telefono",
  "email",
  "direccion",
  "pedido",
  "ventana_desde",
  "ventana_hasta",
] as const;

export const PLANTILLA_TIENDA_CSV_EJEMPLO: string[][] = [
  [
    "Ana Lopez",
    "11-5555-1001",
    "ana.lopez@ejemplo.com",
    "Av. Santa Fe 2450 4B, CABA",
    "1001",
    "10:00",
    "14:00",
  ],
  [
    "Carlos Ruiz",
    "11-5555-1002",
    "carlos.ruiz@ejemplo.com",
    "Calle Mitre 850, Vicente Lopez, Buenos Aires",
    "1002",
    "14:00",
    "18:00",
  ],
  [
    "Lucia Fernandez",
    "11-5555-1003",
    "",
    "Av. Rivadavia 5200, Caballito, CABA",
    "1003",
    "",
    "",
  ],
  [
    "Martin Soto",
    "11-5555-1004",
    "martin.soto@ejemplo.com",
    "Thames 1200, Palermo, CABA",
    "",
    "09:00",
    "13:00",
  ],
  [
    "Sofia Blanco",
    "",
    "sofia.blanco@ejemplo.com",
    "Defensa 980 PB, San Telmo, CABA",
    "1005",
    "16:00",
    "20:00",
  ],
  [
    "Diego Castro",
    "11-5555-1006",
    "",
    "Av. Libertador 3500, Olivos, Buenos Aires",
    "",
    "",
    "",
  ],
];

export function buildPlantillaEnviosTiendaCsv(): string {
  return buildPlantillaCsv(
    PLANTILLA_TIENDA_CSV_HEADERS,
    PLANTILLA_TIENDA_CSV_EJEMPLO,
  );
}

export type GuiaTiendaSlug =
  | "tienda-cargar-envio"
  | "tienda-importar-excel"
  | "tienda-conectar-tienda"
  | "tienda-seguimiento"
  | "tienda-facturacion";

export type GuiaTienda = Omit<GuiaKit, "slug"> & { slug: GuiaTiendaSlug };

/** Gu\u00EDa de importaci\u00F3n del portal (link "Ver gu\u00EDa" del di\u00E1logo en modo cliente). */
export const GUIA_TIENDA_IMPORTAR_SLUG: GuiaTiendaSlug = "tienda-importar-excel";
export const GUIA_TIENDA_IMPORTAR_PATH = `/ayuda/${GUIA_TIENDA_IMPORTAR_SLUG}`;

/** Gu\u00EDa de importaci\u00F3n del panel de la log\u00EDstica. */
export const GUIA_IMPORTAR_PATH = "/ayuda/importar-csv";

/** Gu\u00EDas para tiendas (portal /cliente). Sin capturas: pasos en texto. */
export const GUIAS_TIENDA: GuiaTienda[] = [
  {
    slug: "tienda-cargar-envio",
    titulo: "Carg\u00E1 un env\u00EDo a mano",
    resumen:
      "Carg\u00E1 un pedido desde el portal con los datos del comprador para que tu log\u00EDstica lo entregue.",
    minutos: 2,
    pasos: [
      {
        texto:
          "Entr\u00E1 a tukit.app, toc\u00E1 Ingresar y us\u00E1 el usuario de tu tienda y tu contrase\u00F1a.",
      },
      {
        titulo: "\u00BFNo te acord\u00E1s la contrase\u00F1a?",
        texto:
          "Pedile a tu log\u00EDstica un link para elegir una nueva. Si tu cuenta tiene email, tambi\u00E9n pod\u00E9s usar \u201C\u00BFOlvidaste tu contrase\u00F1a?\u201D en el login.",
      },
      {
        texto:
          "En Inicio toc\u00E1 Nuevo env\u00EDo (o el + de la barra de abajo) y eleg\u00ED Manual.",
      },
      {
        texto:
          "Complet\u00E1 Destinatario y Direcci\u00F3n, que son obligatorios. Eleg\u00ED la direcci\u00F3n de las sugerencias para que el chofer la encuentre en el mapa.",
      },
      {
        texto:
          "Sum\u00E1 tel\u00E9fono y email del comprador: as\u00ED puede recibir los avisos del env\u00EDo con el link de seguimiento. Si tiene horario, complet\u00E1 la ventana desde/hasta y dej\u00E1 notas para el chofer si hace falta.",
      },
      {
        texto: "Toc\u00E1 Crear env\u00EDo.",
        confirmacion:
          "El env\u00EDo queda Pendiente hasta que tu log\u00EDstica lo asigne a un chofer. Lo ves en Env\u00EDos.",
      },
    ],
    ctaLabel: "Cargar un env\u00EDo",
    ctaHref: "/cliente/nuevo",
  },
  {
    slug: "tienda-importar-excel",
    titulo: "Import\u00E1 tus env\u00EDos desde Excel",
    resumen: "Carg\u00E1 muchos pedidos de una vez con la plantilla para tiendas.",
    minutos: 4,
    pasos: [
      {
        texto:
          "Descarg\u00E1 la plantilla para tiendas (6 ejemplos). Columnas: destinatario, telefono, email, direccion, pedido, ventana_desde, ventana_hasta. Obligatorios: destinatario y direcci\u00F3n.",
        ctaLabel: "Descargar plantilla",
        ctaHref: PLANTILLA_TIENDA_CSV_PATH,
      },
      {
        texto:
          "Reemplaz\u00E1 las filas de ejemplo con tus pedidos, una fila por env\u00EDo. Escrib\u00ED el tel\u00E9fono con guiones (11-5555-1001) para que Excel no lo convierta en n\u00FAmero.",
      },
      {
        texto:
          "Si el comprador tiene horario, pon\u00E9 la ventana en formato HH:MM (por ejemplo 14:00 y 18:00): se toma como horario del d\u00EDa en que import\u00E1s. En pedido pon\u00E9 tu n\u00FAmero de pedido: si lo volv\u00E9s a importar, no se carga dos veces.",
      },
      {
        texto:
          "No hace falta poner el nombre de tu tienda: todo lo que import\u00E1s desde el portal queda a tu nombre.",
      },
      {
        texto:
          "Guard\u00E1 el archivo como .xlsx o .csv. En el portal toc\u00E1 Nuevo env\u00EDo, eleg\u00ED Importar Excel y sub\u00ED el archivo.",
      },
      {
        texto: "Revis\u00E1 la vista previa y toc\u00E1 Importar.",
        confirmacion:
          "Los env\u00EDos aparecen en Env\u00EDos como Pendientes. Si alguna fila tiene un error (por ejemplo, sin direcci\u00F3n) o ya estaba cargada, te avisamos cu\u00E1l y no se importa.",
      },
    ],
    ctaLabel: "Ir a mis env\u00EDos",
    ctaHref: "/cliente/envios",
  },
  {
    slug: "tienda-conectar-tienda",
    titulo: "Conect\u00E1 Tiendanube o Mercado Libre",
    resumen:
      "Tus pedidos pagos llegan solos a una bandeja y vos eleg\u00EDs cu\u00E1les mandar a tu log\u00EDstica.",
    minutos: 3,
    pasos: [
      {
        texto:
          "Desde el portal, entr\u00E1 a Mis tiendas (tukit.app/cliente/integraciones).",
      },
      {
        texto:
          "En Conectar eleg\u00ED Tiendanube o Mercado Libre Flex y toc\u00E1 Conectar. Te lleva a la plataforma para autorizar el acceso: acept\u00E1 y volv\u00E9s al portal.",
      },
      {
        titulo: "\u00BFDice \u201CNo disponible\u201D?",
        texto:
          "Esa conexi\u00F3n todav\u00EDa no est\u00E1 habilitada. Consultale a tu log\u00EDstica.",
      },
      {
        texto:
          "Cuando vuelvas, vas a ver la tienda conectada en la lista, con la \u00FAltima sincronizaci\u00F3n.",
      },
      {
        texto:
          "Cada pedido pago aparece en la bandeja de Mis tiendas. Seleccion\u00E1 los que quer\u00E9s despachar y toc\u00E1 Enviar seleccionados (o Enviar en cada uno).",
        confirmacion:
          "Los pedidos enviados pasan a Env\u00EDos y tu log\u00EDstica ya los ve para asignarlos.",
      },
    ],
    ctaLabel: "Ir a Mis tiendas",
    ctaHref: "/cliente/integraciones",
  },
  {
    slug: "tienda-seguimiento",
    titulo: "Compart\u00ED el seguimiento con tu comprador",
    resumen:
      "Cada env\u00EDo tiene un n\u00FAmero y un link para que tu comprador vea d\u00F3nde est\u00E1 su pedido.",
    minutos: 2,
    pasos: [
      {
        texto:
          "Cuando cargues el env\u00EDo, sum\u00E1 email y tel\u00E9fono del comprador: as\u00ED puede recibir los avisos con el link de seguimiento sin que hagas nada.",
      },
      {
        texto: "En Env\u00EDos abr\u00ED el env\u00EDo. Arriba vas a ver el N\u00FAmero de env\u00EDo.",
      },
      {
        texto:
          "Toc\u00E1 Copiar link y peg\u00E1selo al comprador por WhatsApp o por donde hablen. Con Abrir seguimiento ves lo mismo que ve \u00E9l.",
      },
      {
        texto:
          "Si el comprador perdi\u00F3 el link, pasale el n\u00FAmero de env\u00EDo: lo puede buscar en tukit.app, en Seguimiento.",
      },
    ],
    ctaLabel: "Ir a mis env\u00EDos",
    ctaHref: "/cliente/envios",
  },
  {
    slug: "tienda-facturacion",
    titulo: "Revis\u00E1 tus liquidaciones",
    resumen:
      "Mir\u00E1 cu\u00E1nto te liquida tu log\u00EDstica por las entregas, qu\u00E9 est\u00E1 pendiente y descarg\u00E1 el detalle.",
    minutos: 2,
    pasos: [
      { texto: "En la barra de abajo del portal toc\u00E1 Facturaci\u00F3n." },
      {
        texto:
          "Arriba ves dos totales: Pendiente (lo que falta pagar) y Pagado.",
      },
      {
        texto:
          "Cada liquidaci\u00F3n muestra la fecha, la cantidad de entregas, el total y el estado: Pendiente o Pagada.",
      },
      {
        texto:
          "Entr\u00E1 a una liquidaci\u00F3n para ver los env\u00EDos incluidos, o toc\u00E1 PDF para descargarla.",
      },
      {
        titulo: "\u00BFAlgo no cierra?",
        texto:
          "Si ves un env\u00EDo que no corresponde o un monto que no esperabas, escribile a tu log\u00EDstica con el n\u00FAmero de env\u00EDo.",
      },
    ],
    ctaLabel: "Ir a Facturaci\u00F3n",
    ctaHref: "/cliente/facturacion",
  },
];

export type GuiaAyudaSlug = GuiaKitSlug | GuiaTiendaSlug;
export type GuiaAudiencia = "logistica" | "tienda";

export const GUIA_AUDIENCIA_LABEL: Record<GuiaAudiencia, string> = {
  logistica: "Para log\u00EDsticas",
  tienda: "Para tiendas",
};

/** Ancla del \u00EDndice /ayuda para cada audiencia. */
export const GUIA_AUDIENCIA_ANCLA: Record<GuiaAudiencia, string> = {
  logistica: "logisticas",
  tienda: "tiendas",
};

export function todosLosSlugsAyuda(): GuiaAyudaSlug[] {
  return [...GUIAS_KIT.map((g) => g.slug), ...GUIAS_TIENDA.map((g) => g.slug)];
}

/** Gu\u00EDa de /ayuda (log\u00EDstica o tienda) y la siguiente del mismo recorrido. */
export function guiaAyudaBySlug(slug: string): {
  guia: GuiaKit | GuiaTienda;
  audiencia: GuiaAudiencia;
  siguiente: GuiaKit | GuiaTienda | null;
} | null {
  const kit = guiaBySlug(slug);
  if (kit) {
    return { guia: kit, audiencia: "logistica", siguiente: siguienteGuia(slug) };
  }
  const i = GUIAS_TIENDA.findIndex((g) => g.slug === slug);
  if (i < 0) return null;
  return {
    guia: GUIAS_TIENDA[i]!,
    audiencia: "tienda",
    siguiente: GUIAS_TIENDA[i + 1] ?? null,
  };
}
