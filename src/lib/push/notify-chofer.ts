import { sendPushToChoferAsync } from "@/lib/push/send";
import { getAppBaseUrl } from "@/lib/etiquetas/app-url";

export function notifyChoferNuevaRuta(choferId: string, paradas: number) {
  sendPushToChoferAsync(choferId, {
    title: "Nueva ruta asignada",
    body: `${paradas} parada${paradas === 1 ? "" : "s"} — abrí la app para ver el recorrido`,
    url: `${getAppBaseUrl()}/chofer`,
  });
}

export function notifyChoferParadasAgregadas(choferId: string, nuevas: number) {
  sendPushToChoferAsync(choferId, {
    title: "Paradas nuevas en tu ruta",
    body: `Se agregaron ${nuevas} parada${nuevas === 1 ? "" : "s"} a tu ruta de hoy`,
    url: `${getAppBaseUrl()}/chofer`,
  });
}

export function notifyChoferParadasRemovidas(choferId: string, removidas: number) {
  sendPushToChoferAsync(choferId, {
    title: "Paradas quitadas de tu ruta",
    body: `Se desasignaron ${removidas} parada${removidas === 1 ? "" : "s"} de tu ruta de hoy`,
    url: `${getAppBaseUrl()}/chofer`,
  });
}

/** Aviso ~15 min antes de que venza la ventana de entrega. */
export function notifyChoferVentanaPorVencer(
  choferId: string,
  input: { destinatarios: string[]; minutos: number },
) {
  const n = input.destinatarios.length;
  const mins = Math.max(1, input.minutos);
  const lista =
    n === 1
      ? input.destinatarios[0]
      : n === 2
        ? `${input.destinatarios[0]} y ${input.destinatarios[1]}`
        : `${input.destinatarios[0]} y ${n - 1} más`;

  sendPushToChoferAsync(choferId, {
    title:
      n === 1
        ? `Quedan ${mins} min para entregar`
        : `${n} pedidos vencen en ${mins} min`,
    body: `${lista}. ¿Llegás o lo dejás para mañana? Abrí la app.`,
    url: `${getAppBaseUrl()}/chofer`,
    tag: "ventana-por-vencer",
    requireInteraction: true,
  });
}
