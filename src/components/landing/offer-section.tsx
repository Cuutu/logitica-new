import { ArrowRight } from "lucide-react";
import { LANDING, LANDING_OFFER_POINTS } from "@/lib/landing";

export function OfferSection() {
  return (
    <section
      id="oferta"
      className="border-t border-white/[0.06] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.02] to-transparent px-6 py-12 sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-16 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full bg-[#05BA75]/15 blur-3xl" />

          <div className="relative grid gap-10 lg:grid-cols-[1.2fr_0.9fr] lg:items-start">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
                Acceso anticipado
              </p>
              <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.1rem)] font-bold leading-[1.05] tracking-tight">
                Probá tukit.app durante {LANDING.offerMonths} meses sin cargo.
              </h2>
              <p className="tukit-body mt-4 max-w-lg text-base leading-relaxed text-white/50">
                Te ayudamos a configurar tu operación, conectar tus canales y
                empezar a gestionar tus repartos desde un solo lugar.
              </p>
              {LANDING.earlyAccessNote ? (
                <p className="tukit-body mt-4 max-w-lg text-sm text-white/40">
                  {LANDING.earlyAccessNote}
                </p>
              ) : null}
            </div>

            <div>
              <ul className="space-y-3">
                {LANDING_OFFER_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-sm text-white/65"
                  >
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#05BA75]" />
                    {point}
                  </li>
                ))}
              </ul>

              <a
                href={LANDING.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tukit-btn-primary mt-8 w-full sm:w-auto"
              >
                {LANDING.ctaPrimary}
                <ArrowRight className="size-4" />
              </a>
              <p className="mt-3 text-xs text-white/35">{LANDING.trustLine}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
