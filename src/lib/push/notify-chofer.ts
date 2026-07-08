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
