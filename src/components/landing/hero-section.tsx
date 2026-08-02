import { LANDING } from "@/lib/landing";
import { MarketingCtaGroup } from "./marketing-shell";
import { ProductPreview } from "./product-preview";
import { HeroBackdrop } from "./hero-backdrop";

export function HeroSection() {
  return (
    <section className="relative flex min-h-[min(100dvh,880px)] flex-col overflow-hidden lg:min-h-dvh">
      <HeroBackdrop />

      <div className="relative mx-auto flex w-full max-w-6xl flex-1 items-center pb-10 pt-[5.5rem] pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:pb-12 sm:pt-24 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] lg:pt-[6.25rem]">
        <div className="grid w-full items-center gap-9 sm:gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-6 xl:gap-8">
          <div className="tukit-enter relative z-20 min-w-0 max-w-xl lg:max-w-none">
            <p className="max-w-md text-[13px] font-medium leading-snug tracking-wide text-white/50 sm:text-sm">
              {LANDING.hero.eyebrow}
            </p>

            <h1 className="tukit-display mt-4 max-w-[18ch] text-[clamp(2rem,4.6vw,3.15rem)] font-bold leading-[1.08] tracking-[-0.04em] sm:mt-5 sm:max-w-none">
              {/* Desktop: 2 bloques fijos. Mobile: saltos cortos. */}
              <span className="block text-white">
                <span className="hidden md:inline">
                  Dejá Excel y WhatsApp.
                </span>
                <span className="md:hidden">
                  Dejá Excel y
                  <br />
                  WhatsApp.
                </span>
              </span>
              <span className="mt-1 block text-[#05BA75]">
                <span className="hidden md:inline">
                  Tu logística, bajo control.
                </span>
                <span className="md:hidden">
                  Tu logística,
                  <br />
                  bajo control.
                </span>
              </span>
            </h1>

            <p className="tukit-body mt-5 max-w-[28rem] text-[15px] leading-relaxed text-white/60 sm:mt-6 sm:text-base">
              {LANDING.hero.description}
            </p>

            <MarketingCtaGroup className="mt-7 sm:mt-8" />

            <p className="tukit-body mt-4 text-[13px] text-white/40 sm:mt-5 sm:text-sm">
              {LANDING.hero.trustLine}
            </p>
          </div>

          <div className="tukit-enter-delay relative z-10 min-w-0 overflow-visible">
            <div className="mx-auto w-full max-w-[480px] sm:max-w-[520px] lg:mx-0 lg:max-w-none lg:pl-2">
              <ProductPreview floating />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
