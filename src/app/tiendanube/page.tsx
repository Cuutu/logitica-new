import type { Metadata } from "next";
import { SolutionPage } from "@/components/landing/solution-page";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Software de reparto para Tiendanube",
  description:
    "Importá pedidos de Tiendanube, organizá entregas, asigná choferes y enviá seguimiento al cliente con tukit.app.",
  alternates: { canonical: "/tiendanube" },
  openGraph: {
    title: "Software de reparto para Tiendanube · tukit.app",
    description:
      "Importá pedidos de tu tienda y operá el reparto desde un solo lugar.",
  },
};

export default function TiendanubePage() {
  return (
    <SolutionPage
      content={{
        slug: "tiendanube",
        eyebrow: "Tiendanube",
        title: "Software de reparto para Tiendanube",
        description:
          "Traé los pedidos de tu tienda a tukit.app, armá rutas y dale a tus clientes un seguimiento claro sin depender de chats sueltos.",
        problemTitle: "El problema",
        problemBody:
          "Cuando los pedidos salen de Tiendanube, la operación de calle suele pasar a Excel, WhatsApp y planillas. Se pierde control del estado, del chofer y de lo que el cliente necesita saber.",
        solutionTitle: "La solución",
        solutionBody:
          "tukit.app te permite importar pedidos de Tiendanube y organizarlos dentro de tu operación de reparto: rutas, asignación de choferes y enlace de seguimiento para el destinatario.",
        features: [
          {
            title: "Importación de pedidos",
            body: "Traé pedidos de tu tienda y dejá listos los envíos para operar.",
          },
          {
            title: "Rutas y asignación",
            body: "Agrupá entregas, asigná repartidores y ordená las paradas del día.",
          },
          {
            title: "Seguimiento al cliente",
            body: "Compartí un link de estado y reducí las consultas por WhatsApp.",
          },
          {
            title: "Estados centralizados",
            body: "Mirá qué salió, qué se entregó y qué quedó pendiente desde el panel.",
          },
          {
            title: "Carga complementaria",
            body: "También podés sumar envíos manuales o por archivo cuando haga falta.",
          },
          {
            title: "Acceso anticipado",
            body: `${LANDING.offerMonths} meses sin cargo, sin tarjeta y con acompañamiento.`,
          },
        ],
        faqs: [
          {
            q: "¿Reemplaza Tiendanube?",
            a: "No. tukit.app se apoya en tu tienda para operar el reparto; no reemplaza el canal de venta.",
          },
          {
            q: "¿Qué hace la integración hoy?",
            a: "Permite importar pedidos de la tienda y organizarlos dentro de tu operación. El alcance exacto depende de la configuración de tu cuenta.",
          },
          {
            q: "¿Puedo seguir cargando envíos a mano?",
            a: "Sí. La integración no es un requisito: también podés cargar envíos manualmente o por archivo.",
          },
        ],
      }}
    />
  );
}
