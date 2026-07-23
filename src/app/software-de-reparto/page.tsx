import type { Metadata } from "next";
import { SolutionPage } from "@/components/landing/solution-page";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Software de reparto y última milla",
  description:
    "Reemplazá Excel y WhatsApp por un software de rutas, choferes y seguimiento de entregas. tukit.app para e-commerce y operadores de reparto.",
  alternates: { canonical: "/software-de-reparto" },
  openGraph: {
    title: "Software de reparto y última milla · tukit.app",
    description:
      "Pedidos, rutas, choferes y tracking en un solo lugar. Hecho para operaciones que hoy viven en Excel y WhatsApp.",
  },
};

export default function SoftwareDeRepartoPage() {
  return (
    <SolutionPage
      content={{
        slug: "software-de-reparto",
        eyebrow: "Software de reparto",
        title: "Software de reparto y última milla",
        description:
          "Para empresas que hoy coordinan entregas con Excel, WhatsApp y varias plataformas. Un solo lugar para pedidos, rutas, choferes y seguimiento.",
        problemTitle: "Si esto te suena familiar",
        problemBody:
          "Pedidos que llegan por distintos canales, rutas armadas a mano, choferes que avisan por chat y clientes que preguntan a cada rato dónde está el paquete. La operación funciona, pero cuesta escalarla con control.",
        solutionTitle: "Qué cambia con tukit.app",
        solutionBody:
          "Centralizás la operación del día: cargás o importás envíos, armás rutas, asignás repartidores y compartís un enlace de seguimiento. Menos fricción entre oficina y calle.",
        features: [
          {
            title: "Sin depender solo de Excel",
            body: "Dejá de mover estados en planillas sueltas. El panel concentra lo urgente del día.",
          },
          {
            title: "Menos WhatsApp operativo",
            body: "El chofer marca entregas y el cliente consulta el tracking sin pedirte updates constantes.",
          },
          {
            title: "Flota propia o tercerizada",
            body: "Organizá repartidores según tu modelo de operación.",
          },
          {
            title: "Canales de e-commerce",
            body: "Conectá Tiendanube y Mercado Libre cuando te sirva, o cargá envíos a mano.",
          },
          {
            title: "Visibilidad en vivo",
            body: "Sabés qué está en calle, qué se entregó y qué quedó pendiente.",
          },
          {
            title: "Puesta en marcha acompañada",
            body: `${LANDING.offerMonths} meses sin cargo para probar con tu operación real.`,
          },
        ],
        faqs: [
          {
            q: "¿Es solo para marketplaces?",
            a: "No. Sirve para tiendas online, comercios con entrega propia y operadores que reparte para terceros.",
          },
          {
            q: "¿Necesito cambiar todo de un día para el otro?",
            a: "No. El acceso anticipado incluye acompañamiento para configurar la operación de forma gradual.",
          },
          {
            q: "¿El cliente final usa una app?",
            a: "No hace falta. Recibe un enlace de seguimiento y consulta el estado sin registrarse.",
          },
        ],
      }}
    />
  );
}
