export function formatCodigoDisplay(codigo: string) {
  if (codigo.length <= 12) return codigo.toUpperCase();
  return `${codigo.slice(0, 4)}…${codigo.slice(-6)}`.toUpperCase();
}

export function formatVentanaLabel(
  desde: Date | null,
  hasta: Date | null,
): string | null {
  if (!desde && !hasta) return null;
  const fmt = new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (desde && hasta) return `${fmt.format(desde)} – ${fmt.format(hasta)}`;
  if (desde) return `Desde ${fmt.format(desde)}`;
  return `Hasta ${fmt.format(hasta!)}`;
}
