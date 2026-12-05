/** Lado mayor máximo de las fotos de evidencia (px). */
export const FOTO_MAX_LADO = 1280;
/** Calidad JPEG de las fotos comprimidas. */
export const FOTO_CALIDAD = 0.75;

/** Dimensiones para que el lado mayor no supere `maxLado` (sin agrandar). */
export function calcularDimensionesReducidas(
  width: number,
  height: number,
  maxLado = FOTO_MAX_LADO,
): { width: number; height: number; reducida: boolean } {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return { width: 0, height: 0, reducida: false };
  }
  const mayor = Math.max(width, height);
  if (mayor <= maxLado) return { width, height, reducida: false };
  const escala = maxLado / mayor;
  return {
    width: Math.max(1, Math.round(width * escala)),
    height: Math.max(1, Math.round(height * escala)),
    reducida: true,
  };
}

export function nombreJpg(nombre: string): string {
  const base = nombre.replace(/\.[^./\\]+$/, "").trim() || "foto";
  return `${base}.jpg`;
}

function cargarImagen(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen"));
    };
    img.src = url;
  });
}

/**
 * Achica la foto en el navegador (lado mayor ≤ 1280 px, JPEG ~0,75) antes de
 * subirla o guardarla offline. Si algo falla devuelve el archivo original.
 * El <img> ya respeta la orientación EXIF en navegadores actuales.
 */
export async function comprimirFoto(
  file: File,
  opts: { maxLado?: number; calidad?: number } = {},
): Promise<File> {
  if (typeof document === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }
  try {
    const img = await cargarImagen(file);
    const dims = calcularDimensionesReducidas(
      img.naturalWidth,
      img.naturalHeight,
      opts.maxLado ?? FOTO_MAX_LADO,
    );
    if (dims.width === 0) return file;

    const canvas = document.createElement("canvas");
    canvas.width = dims.width;
    canvas.height = dims.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, dims.width, dims.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", opts.calidad ?? FOTO_CALIDAD),
    );
    if (!blob || blob.size === 0) return file;
    // Si ya era chica y comprimir no ayuda, mandamos la original.
    if (!dims.reducida && blob.size >= file.size) return file;

    return new File([blob], nombreJpg(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
