export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatDateTimeAR(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateShortAR(date: Date) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatVentana(desde: Date | null, hasta: Date | null) {
  if (!desde && !hasta) return null;

  const timeFmt = new Intl.DateTimeFormat("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dayFmt = new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (desde && hasta) {
    const sameDay = desde.toDateString() === hasta.toDateString();
    if (sameDay) {
      return `${dayFmt.format(desde)} entre ${timeFmt.format(desde)} y ${timeFmt.format(hasta)} hs`;
    }
    return `${formatDateTimeAR(desde)} — ${formatDateTimeAR(hasta)}`;
  }

  if (desde) return `Desde ${formatDateTimeAR(desde)}`;
  return `Hasta ${formatDateTimeAR(hasta!)}`;
}
