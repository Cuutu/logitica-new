import { LANDING_PAIN } from "@/lib/landing";

export function PainSection() {
  const p = LANDING_PAIN;

  return (
    <section
      id="dolor"
      className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#05BA75]/40 to-transparent" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="tukit-enter mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            {p.eyebrow}
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em]">
            {p.title}
          </h2>
          <p className="tukit-body mt-4 text-base leading-relaxed text-white/45">
            {p.description}
          </p>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-2 md:gap-6">
          <div className="rounded-[1.5rem] border border-white/[0.09] bg-white/[0.02] p-6 sm:p-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/35">
              Hoy
            </p>
            <ul className="mt-5 space-y-3.5">
              {p.before.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-white/50"
                >
                  <span
                    aria-hidden
                    className="mt-1.5 size-1.5 shrink-0 rounded-full bg-white/25"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[1.5rem] border border-[#05BA75]/30 bg-[#05BA75]/[0.06] p-6 sm:p-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
              Con tukit
            </p>
            <ul className="mt-5 space-y-3.5">
              {p.after.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-white/80"
                >
                  <span
                    aria-hidden
                    className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#05BA75]"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
