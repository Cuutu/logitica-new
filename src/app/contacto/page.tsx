import type { Metadata } from "next";
import {
  MarketingShell,
  MarketingPageHeader,
} from "@/components/landing/marketing-shell";
import { ContactForm } from "@/components/landing/contact-form";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: "Contacto",
  description:
    "Coordiná una demo de tukit.app o escribinos para conocer cómo organizar envíos, rutas y entregas.",
  alternates: { canonical: "/contacto" },
  openGraph: {
    title: `Contacto · ${LANDING.displayName}`,
    description:
      "Escribinos por WhatsApp, email o formulario para coordinar una demostración.",
  },
};

export default function ContactoPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Contacto"
        title="Hablemos de tu operación"
        description="Coordiná una demo o escribinos. Te mostramos cómo Tukit se adapta a tu flujo de envíos, rutas y entregas."
      />

      <div className="mx-auto grid max-w-6xl gap-8 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(5rem,env(safe-area-inset-bottom))] sm:gap-10 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <aside className="order-2 space-y-4 lg:order-1">
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#05BA75]">
              WhatsApp
            </p>
            <p className="tukit-body mt-3 text-sm leading-relaxed text-white/55">
              El canal más rápido para coordinar una demostración.
            </p>
            <a
              href={LANDING.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tukit-btn-primary mt-5 min-h-11 w-full"
            >
              {LANDING.ctaDemo}
            </a>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#05BA75]">
              Email
            </p>
            <a
              href={`mailto:${LANDING.email}`}
              className="tukit-display mt-3 block break-all text-lg font-semibold text-white transition hover:text-[#05BA75] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#05BA75]"
            >
              {LANDING.email}
            </a>
            <p className="tukit-body mt-2 text-sm text-white/45">
              También podés escribirnos por correo.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#05BA75]">
              Qué esperamos
            </p>
            <ul className="tukit-body mt-3 space-y-2 text-sm leading-relaxed text-white/55">
              <li>Demo enfocada en tu flujo actual.</li>
              <li>Propuesta según el volumen de paquetes.</li>
              <li>Sin cuenta automática al pedir una demo.</li>
            </ul>
          </div>
        </aside>

        <div className="order-1 rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8 lg:order-2">
          <h2 className="tukit-display text-xl font-semibold tracking-tight text-white">
            Escribinos
          </h2>
          <p className="tukit-body mt-2 text-sm leading-relaxed text-white/55">
            Completá el formulario y te respondemos para coordinar la demo o
            resolver tu consulta.
          </p>
          <div className="mt-6">
            <ContactForm />
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
