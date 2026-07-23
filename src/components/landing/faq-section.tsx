"use client";

import { LANDING_FAQ } from "@/lib/landing";

export function FaqSection() {
  return (
    <section
      id="faq"
      className="relative border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <div className="text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Preguntas frecuentes
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(1.85rem,4vw,2.75rem)] font-bold tracking-[-0.035em]">
            Antes de escribirnos
          </h2>
        </div>

        <div className="mt-12 space-y-3">
          {LANDING_FAQ.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-white/[0.09] bg-white/[0.03] open:border-[#05BA75]/25 open:bg-white/[0.04]"
            >
              <summary className="tukit-display cursor-pointer list-none px-5 py-4 text-left text-[15px] font-semibold tracking-tight marker:content-none sm:px-6 sm:text-base [&::-webkit-details-marker]:hidden">
                <span className="flex items-start justify-between gap-4">
                  <span>{item.q}</span>
                  <span
                    aria-hidden
                    className="mt-0.5 shrink-0 text-white/35 transition group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="tukit-body border-t border-white/[0.06] px-5 py-4 text-sm leading-relaxed text-white/50 sm:px-6 sm:text-[15px]">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
