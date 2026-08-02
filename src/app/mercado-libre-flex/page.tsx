import type { Metadata } from "next";
import { SolutionPage } from "@/components/landing/solution-page";
import { LANDING, INTEGRATION_STATUS_LABEL, INTEGRATION_STATUSES } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Gestión de envíos para Mercado Libre Flex",
  description:
    "Centralizá envíos compatibles con tu operación de Mercado Libre Flex y administralos junto al resto de tus entregas con tukit.app.",
  alternates: { canonical: "/mercado-libre-flex" },
  openGraph: {
    title: "Gestión de envíos para Mercado Libre Flex · tukit.app",
    description:
      "Organizá envíos Flex junto al resto de tu operación de reparto.",
  },
};

export default function MercadoLibreFlexPage() {
  const status = INTEGRATION_STATUS_LABEL[INTEGRATION_STATUSES.mercadolibre];

  return (
    <SolutionPage
      content={{
        slug: "mercado-libre-flex",
        eyebrow: `Mercado Libre Flex · ${status}`,
        title: "Gestión de envíos para Mercado Libre Flex",
        description:
          "Centralizá los envíos compatibles con tu operación y administralos junto con el resto de tus entregas del día.",
        problemTitle: "El problema",
        problemBody:
          "Operar Flex junto a otras entregas propias suele fragmentar la información: un canal por un lado, WhatsApp y planillas por otro. Cuesta ver la ruta completa del día.",
        solutionTitle: "La solución",
        solutionBody:
          "tukit.app busca centralizar envíos compatibles con tu operación Flex para que puedas armar rutas, asignar choferes y seguir estados junto al resto de tus entregas. El alcance disponible puede variar según el acceso y la configuración.",
        features: [
          {
            title: "Centralización operativa",
            body: "Administrá envíos Flex junto a pedidos de otros canales en una sola vista.",
          },
          {
            title: "Rutas del día",
            body: "Armá recorridos mezclando entregas propias y envíos compatibles de Flex.",
          },
          {
            title: "Choferes en calle",
            body: "Asigná paradas y seguí el avance de cada repartidor.",
          },
          {
            title: "Estados claros",
            body: "Reducí la incertidumbre sobre qué se entregó y qué quedó pendiente.",
          },
          {
            title: "Transparencia de alcance",
            body: `Estado actual de la integración: ${status}. No prometemos sincronizaciones que todavía no estén habilitadas en tu cuenta.`,
          },
          {
            title: "Implementación acompañada",
            body: "Te ayudamos a configurar la operación Flex junto al resto de tus entregas.",
          },
        ],
        faqs: [
          {
            q: "¿Soporta todo Mercado Libre?",
            a: "Nos enfocamos en envíos compatibles con una operación tipo Flex / reparto propio. No afirmamos cobertura de todos los modos de envío de Mercado Libre.",
          },
          {
            q: "¿La sincronización es automática al 100%?",
            a: "Depende del estado de la integración y de tu configuración. Te contamos el alcance real al coordinar el acceso.",
          },
          {
            q: "¿Puedo usarlo solo con Flex?",
            a: "Podés operar Flex junto a carga manual u otros canales. No hace falta tener todos los canales conectados.",
          },
        ],
      }}
    />
  );
}
