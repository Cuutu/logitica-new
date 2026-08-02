import Link from "next/link";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import { LANDING } from "@/lib/landing";
import { LandingNav } from "./landing-nav";
import { LandingFooter } from "./landing-footer";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tukit-display",
});

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tukit-body",
});

export function MarketingShell({
  children,
  navMode = "home",
}: {
  children: React.ReactNode;
  navMode?: "home" | "page";
}) {
  return (
    <div
      className={`${display.variable} ${body.variable} tukit-landing min-h-dvh bg-[#050505] text-white antialiased`}
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#05BA75]/[0.07] blur-[120px]" />
      </div>
      <LandingNav mode={navMode} />
      <div className="relative z-10">{children}</div>
      <LandingFooter />
    </div>
  );
}

export function MarketingCtaGroup({
  className = "",
  secondaryHref = LANDING.ctaSecondaryHref,
}: {
  className?: string;
  secondaryHref?: string;
}) {
  return (
    <div className={className}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <a
          href={LANDING.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tukit-btn-primary w-full sm:w-auto"
        >
          {LANDING.ctaPrimary}
          <span aria-hidden>→</span>
        </a>
        <a
          href={secondaryHref}
          className="tukit-btn-ghost w-full sm:w-auto"
        >
          {LANDING.ctaSecondary}
        </a>
      </div>
    </div>
  );
}

export function MarketingPageHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <header className="mx-auto max-w-3xl pb-10 pt-28 text-center pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] sm:pb-10 sm:pt-32 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
      {eyebrow ? (
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="tukit-display mt-4 text-balance text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em] text-white">
        {title}
      </h1>
      {description ? (
        <p className="tukit-body mt-4 text-base leading-relaxed text-white/60 sm:text-lg">
          {description}
        </p>
      ) : null}
    </header>
  );
}

export function LegalDoc({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(6rem,env(safe-area-inset-bottom))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
      <div className="tukit-body space-y-6 text-[15px] leading-relaxed text-white/65 [&_h2]:tukit-display [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-white [&_h3]:mt-6 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-white/90 [&_ul]:list-disc [&_ul]:space-y-2.5 [&_ul]:pl-5 [&_a]:text-[#05BA75] [&_a]:underline-offset-2 hover:[&_a]:underline focus-visible:[&_a]:outline focus-visible:[&_a]:outline-2 focus-visible:[&_a]:outline-offset-2 focus-visible:[&_a]:outline-[#05BA75] [&_strong]:text-white/85">
        {children}
      </div>
      <p className="mt-12 text-xs text-white/40">
        ¿Dudas? Escribinos a{" "}
        <Link href={`mailto:${LANDING.email}`} className="text-[#05BA75]">
          {LANDING.email}
        </Link>{" "}
        o por{" "}
        <a
          href={LANDING.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#05BA75]"
        >
          WhatsApp
        </a>
        .
      </p>
    </article>
  );
}
