/** Validación compartida: misma regla que invitación de chofer (nombre + tel opcional). */
export function validateChoferProfileFields(input: {
  nombre: string;
  telefono?: string;
}) {
  const nombre = input.nombre.trim();
  const telefono = input.telefono?.trim() || "";
  if (!nombre) {
    return { error: "Nombre es obligatorio" as const };
  }
  return { nombre, telefono };
}
