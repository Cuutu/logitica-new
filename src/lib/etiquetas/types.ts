export const LABEL_FORMATS = {
  "10x10": {
    id: "10x10" as const,
    label: "10 × 10 cm",
    description: "Etiqueta térmica cuadrada — 1 por hoja",
    pageSize: "100mm 100mm",
    widthMm: 100,
    heightMm: 100,
    perPage: 1,
  },
  "10x15": {
    id: "10x15" as const,
    label: "10 × 15 cm",
    description: "Etiqueta térmica vertical — 1 por hoja",
    pageSize: "100mm 150mm",
    widthMm: 100,
    heightMm: 150,
    perPage: 1,
  },
  "a4-10x10": {
    id: "a4-10x10" as const,
    label: "A4 — grilla 10×10",
    description: "10 etiquetas por hoja A4 (2 columnas × 5 filas)",
    pageSize: "A4",
    widthMm: 100,
    heightMm: 100,
    perPage: 10,
    cols: 2,
    rows: 5,
  },
  "a4-10x15": {
    id: "a4-10x15" as const,
    label: "A4 — grilla 10×15",
    description: "6 etiquetas por hoja A4 (2 columnas × 3 filas)",
    pageSize: "A4",
    widthMm: 100,
    heightMm: 150,
    perPage: 6,
    cols: 2,
    rows: 3,
  },
} as const;

export type LabelFormatId = keyof typeof LABEL_FORMATS;

export type LabelFormat = (typeof LABEL_FORMATS)[LabelFormatId];

export type LabelEnvio = {
  id: string;
  codigo: string;
  destinatario: string;
  telefono: string | null;
  direccion: string;
  notasEntrega: string | null;
  orden: number | null;
  clienteNombre: string;
  choferNombre: string | null;
  rutaFecha: Date | null;
  ventanaDesde: Date | null;
  ventanaHasta: Date | null;
  trackingUrl: string;
  entregaUrl: string;
  barcodeDataUrl: string;
  qrDataUrl: string;
};

export type LabelOptions = {
  showCliente?: boolean;
  showNotas?: boolean;
  showOrden?: boolean;
  showVentana?: boolean;
  showChofer?: boolean;
};

export const DEFAULT_LABEL_OPTIONS: Required<LabelOptions> = {
  showCliente: true,
  showNotas: true,
  showOrden: true,
  showVentana: false,
  showChofer: false,
};

export function parseLabelFormat(value: string | null | undefined): LabelFormatId {
  if (value && value in LABEL_FORMATS) {
    return value as LabelFormatId;
  }
  return "10x10";
}

export function parseLabelOptions(searchParams: {
  cliente?: string;
  notas?: string;
  orden?: string;
  ventana?: string;
  chofer?: string;
}): Required<LabelOptions> {
  return {
    showCliente: searchParams.cliente !== "0",
    showNotas: searchParams.notas !== "0",
    showOrden: searchParams.orden !== "0",
    showVentana: searchParams.ventana === "1",
    showChofer: searchParams.chofer === "1",
  };
}
