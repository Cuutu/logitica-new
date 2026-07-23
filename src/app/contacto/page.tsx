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
    "Solicitá acceso a tukit.app o escribinos para conocer cómo funciona.",
  alternates: { canonical: "/contacto" },
};

export default function ContactoPage() {
  return (
    <MarketingShell navMode="page">
      <MarketingPageHeader
        eyebrow="Contacto"
        title="Hablemos de tu operación"
        description="Contanos cómo repartís hoy y te armamos el acceso anticipado."
      />

      <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <aside className="space-y-6">
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
              WhatsApp
            </p>
            <p className="tukit-body mt-3 text-sm text-white/50">
              Respuesta rápida para coordinar una demo o el acceso.
            </p>
            <a
              href={LANDING.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tukit-btn-primary mt-5 w-full sm:w-auto"
            >
              Abrir WhatsApp
            </a>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
              Email
            </p>
            <a
              href={`mailto:${LANDING.email}`}
              className="tukit-display mt-3 block text-lg font-semibold text-white hover:text-[#05BA75]"
            >
              {LANDING.email}
            </a>
          </div>
        </aside>

        <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-8">
          <h2 className="tukit-display text-xl font-semibold tracking-tight">
            Formulario
          </h2>
          <p className="tukit-body mt-2 text-sm text-white/45">
            Completá estos datos y te respondemos.
          </p>
          <div className="mt-6">
            <ContactForm />
          </div>
        </div>
      </div>
    </MarketingShell>
  );
}
