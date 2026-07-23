import { LANDING } from "@/lib/landing";
import { MarketingCtaGroup } from "./marketing-shell";
import { ProductPreview } from "./product-preview";
import { HeroBackdrop } from "./hero-backdrop";

export function HeroSection() {
  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden">
      <HeroBackdrop />

      <div className="relative mx-auto flex w-full max-w-6xl flex-1 items-center px-5 pb-10 pt-24 sm:px-8 sm:pb-12 sm:pt-28">
        <div className="grid w-full items-center gap-10 sm:gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
          <div className="tukit-enter relative z-10">
            <p className="max-w-md text-[13px] font-medium leading-snug tracking-wide text-white/45 sm:text-sm">
              {LANDING.hero.eyebrow}
            </p>

            <h1 className="tukit-display mt-5 max-w-[11ch] text-[clamp(2.75rem,8vw,5rem)] font-bold leading-[0.94] tracking-[-0.045em]">
              <span className="block text-white">{LANDING.hero.titleLine1}</span>
              <span className="tukit-control-accent relative mt-1 inline-block text-[#05BA75]">
                {LANDING.hero.titleAccent}
                <span
                  aria-hidden
                  className="tukit-control-underline pointer-events-none absolute -bottom-1 left-0 h-[3px] w-full origin-left rounded-full bg-[#05BA75]/70"
                />
              </span>
            </h1>

            <p className="tukit-body mt-6 max-w-md text-base leading-relaxed text-white/55 sm:text-lg">
              {LANDING.hero.description}
            </p>

            <MarketingCtaGroup className="mt-8" />
          </div>

          <div className="tukit-enter-delay relative z-10 flex justify-center lg:justify-end">
            <ProductPreview floating />
          </div>
        </div>
      </div>
    </section>
  );
}
