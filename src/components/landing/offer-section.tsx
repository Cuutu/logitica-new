import { ArrowRight } from "lucide-react";
import { LANDING, LANDING_OFFER_POINTS } from "@/lib/landing";

export function OfferSection() {
  return (
    <section
      id="oferta"
      className="border-t border-white/[0.06] py-12 sm:py-16 lg:py-[4.25rem]"
    >
      <div className="mx-auto max-w-6xl pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
        <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-white/[0.07] via-white/[0.02] to-transparent px-5 py-7 sm:px-10 sm:py-9">
          <div className="pointer-events-none absolute -right-16 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full bg-[#05BA75]/15 blur-3xl" />

          <div className="relative grid min-w-0 gap-7 lg:grid-cols-[1.2fr_0.9fr] lg:items-center lg:gap-10">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
                Hablemos de tu operación
              </p>
              <h2 className="tukit-display mt-2.5 text-balance text-[clamp(1.75rem,5.5vw,2.85rem)] font-bold leading-[1.08] tracking-tight text-white sm:mt-3 sm:leading-[1.05]">
                Veamos cómo Tukit se adapta a tu operación
              </h2>
              <p className="tukit-body mt-3.5 max-w-lg text-[15px] leading-relaxed text-white/[0.68] sm:mt-3 sm:text-base sm:text-white/70">
                Coordiná una demo y te mostramos cómo organizar envíos, rutas,
                choferes, seguimiento y liquidaciones desde un solo lugar.
              </p>
            </div>

            <div className="min-w-0">
              <ul className="space-y-2.5">
                {LANDING_OFFER_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-sm text-white/75"
                  >
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#05BA75]" />
                    <span className="min-w-0">{point}</span>
                  </li>
                ))}
              </ul>

              <a
                href={LANDING.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tukit-btn-primary mt-3.5 min-h-11 w-full sm:mt-4 sm:w-auto"
              >
                {LANDING.ctaDemo}
                <ArrowRight className="size-4 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
