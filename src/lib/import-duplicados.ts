/**
 * Importación de envíos (Excel/CSV): detección de duplicados y armado del
 * reporte de filas con problema. Puro (sin prisma) → testeable y usable en client.
 */
import { AR_TZ } from "@/lib/timezone-ar";
import { buildCsv } from "@/lib/csv";

export const VENTANA_DUPLICADOS_DIAS = 7;

export type ImportProblemaTipo = "ERROR" | "DUPLICADO";

export type ImportProblema = {
  /** Nº de fila en la planilla (1 = encabezado). */
  fila: number;
  tipo: ImportProblemaTipo;
  motivo: string;
  destinatario?: string;
  direccion?: string;
  telefono?: string;
  pedido?: string;
};

export function normalizarTexto(s: string | null | undefined): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Solo dígitos, últimos 10 (ignora +54 / 9 / 0 / 15 de prefijo). */
export function normalizarTelefono(s: string | null | undefined): string {
  const digits = (s ?? "").replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

/** Nº de pedido como se guarda en `externalId`: sin "#" ni espacios. */
export function limpiarPedido(s: string | null | undefined): string {
  return (s ?? "").trim().replace(/^#\s*/, "").trim().slice(0, 120);
}

function clavePedido(s: string | null | undefined): string {
  return limpiarPedido(s).toLowerCase();
}

export function claveContenido(r: {
  destinatario: string;
  direccion: string;
  telefono?: string | null;
}): string {
  return [
    normalizarTexto(r.destinatario),
    normalizarTexto(r.direccion),
    normalizarTelefono(r.telefono),
  ].join("|");
}

export type FilaParaDuplicados = {
  /** índice en el array original */
  idx: number;
  fila: number;
  clienteId: string;
  pedido?: string | null;
  destinatario: string;
  direccion: string;
  telefono?: string | null;
};

export type EnvioExistente = {
  clienteId: string;
  externalId: string | null;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  createdAt: Date;
  codigo: string;
};

function numeroEnvio(codigo: string) {
  return (codigo.length <= 8 ? codigo : codigo.slice(-8)).toUpperCase();
}

function fechaCorta(d: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: AR_TZ,
    day: "2-digit",
    month: "2-digit",
  }).format(d);
}

/** Dos registros con nº de pedido distinto NO son duplicados aunque coincida el resto. */
function pedidosCompatibles(a: string, b: string) {
  return !(a && b && a !== b);
}

/**
 * Devuelve `idx → motivo` para las filas duplicadas.
 * Duplicado = mismo cliente y (mismo nº de pedido, o mismo destinatario +
 * dirección + teléfono). Contra envíos existentes, el criterio de contenido
 * solo mira los creados en los últimos `ventanaDias`; el de pedido, todos.
 * Dentro del archivo, la primera aparición se importa y las siguientes no.
 */
export function detectarDuplicadosImport(
  filas: FilaParaDuplicados[],
  existentes: EnvioExistente[],
  now = new Date(),
  ventanaDias = VENTANA_DUPLICADOS_DIAS,
): Map<number, string> {
  const desde = now.getTime() - ventanaDias * 24 * 60 * 60 * 1000;

  const existentePorPedido = new Map<string, EnvioExistente>();
  const existentePorContenido = new Map<
    string,
    Array<{ pedido: string; e: EnvioExistente }>
  >();
  for (const e of existentes) {
    const pedido = clavePedido(e.externalId);
    if (pedido) {
      const k = `${e.clienteId}|${pedido}`;
      if (!existentePorPedido.has(k)) existentePorPedido.set(k, e);
    }
    if (e.createdAt.getTime() >= desde) {
      const k = `${e.clienteId}|${claveContenido(e)}`;
      const list = existentePorContenido.get(k) ?? [];
      list.push({ pedido, e });
      existentePorContenido.set(k, list);
    }
  }

  const vistoPorPedido = new Map<string, number>();
  const vistoPorContenido = new Map<string, Array<{ pedido: string; fila: number }>>();
  const out = new Map<number, string>();

  for (const f of filas) {
    const pedido = clavePedido(f.pedido);
    const kContenido = `${f.clienteId}|${claveContenido(f)}`;
    const kPedido = pedido ? `${f.clienteId}|${pedido}` : null;

    let motivo: string | null = null;

    if (kPedido && existentePorPedido.has(kPedido)) {
      const e = existentePorPedido.get(kPedido)!;
      motivo = `Ya existe el envío Nº ${numeroEnvio(e.codigo)} con el pedido #${limpiarPedido(f.pedido)}`;
    }

    if (!motivo) {
      const match = existentePorContenido
        .get(kContenido)
        ?.find((x) => pedidosCompatibles(pedido, x.pedido));
      if (match) {
        motivo = `Igual al envío Nº ${numeroEnvio(match.e.codigo)} cargado el ${fechaCorta(match.e.createdAt)} (mismo destinatario, dirección y teléfono)`;
      }
    }

    if (!motivo && kPedido && vistoPorPedido.has(kPedido)) {
      motivo = `Repetido en el archivo: mismo pedido que la fila ${vistoPorPedido.get(kPedido)}`;
    }

    if (!motivo) {
      const previa = vistoPorContenido
        .get(kContenido)
        ?.find((x) => pedidosCompatibles(pedido, x.pedido));
      if (previa) {
        motivo = `Repetido en el archivo: igual a la fila ${previa.fila}`;
      }
    }

    if (motivo) {
      out.set(f.idx, motivo);
      continue;
    }

    if (kPedido) vistoPorPedido.set(kPedido, f.fila);
    const list = vistoPorContenido.get(kContenido) ?? [];
    list.push({ pedido, fila: f.fila });
    vistoPorContenido.set(kContenido, list);
  }

  return out;
}

export const IMPORT_PROBLEMA_LABEL: Record<ImportProblemaTipo, string> = {
  ERROR: "Error",
  DUPLICADO: "Duplicado",
};

/** "Fila 7: motivo" (formato legacy de errores). */
export function problemaToLinea(p: ImportProblema): string {
  return `Fila ${p.fila}: ${p.tipo === "DUPLICADO" ? "duplicado — " : ""}${p.motivo}`;
}

/**
 * Convierte errores legacy en texto ("Fila 3: falta cliente" / "Pedido 2: …")
 * a problemas estructurados (portal cliente y respuestas viejas).
 */
export function problemasDesdeLineas(lineas: string[]): ImportProblema[] {
  const DUP_PREFIX = /^duplicado\s*[—-]\s*/i;
  return lineas
    .flatMap((l) => l.split("\n"))
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l): ImportProblema => {
      const m = l.match(/^(?:Fila|Pedido)\s+(\d+)\s*:\s*(.*)$/i);
      if (!m) return { fila: 0, tipo: "ERROR", motivo: l };
      const motivo = m[2]!.trim();
      const dup = DUP_PREFIX.test(motivo);
      return {
        fila: Number(m[1]),
        tipo: dup ? "DUPLICADO" : "ERROR",
        motivo: dup ? motivo.replace(DUP_PREFIX, "") : motivo,
      };
    });
}

export function problemasToCsv(problemas: ImportProblema[]): string {
  return buildCsv(
    ["Fila", "Tipo", "Motivo", "Destinatario", "Dirección", "Teléfono", "Pedido"],
    [...problemas]
      .sort((a, b) => a.fila - b.fila)
      .map((p) => [
        p.fila || "",
        IMPORT_PROBLEMA_LABEL[p.tipo],
        p.motivo,
        p.destinatario ?? "",
        p.direccion ?? "",
        p.telefono ?? "",
        p.pedido ?? "",
      ]),
  );
}
