import { LANDING, LANDING_SUPPORT } from "@/lib/landing";

export function SupportSection() {
  const s = LANDING_SUPPORT;

  return (
    <section
      id="soporte"
      className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#05BA75]/40 to-transparent" />
        <div className="absolute right-0 top-1/3 size-[22rem] rounded-full bg-[#05BA75]/[0.08] blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="tukit-enter grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-16">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
              {s.eyebrow}
            </p>
            <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em]">
              {s.title}
            </h2>
            <p className="tukit-body mt-4 max-w-lg text-base leading-relaxed text-white/50">
              {s.description}
            </p>
            <a
              href={LANDING.supportWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tukit-btn-primary mt-8"
            >
              {s.cta}
              <span aria-hidden>→</span>
            </a>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2">
            {s.points.map((point) => (
              <li
                key={point.title}
                className="rounded-[1.25rem] border border-white/[0.09] bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-5 sm:p-6"
              >
                <h3 className="tukit-display text-base font-semibold tracking-tight">
                  {point.title}
                </h3>
                <p className="tukit-body mt-2 text-sm leading-relaxed text-white/45">
                  {point.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
