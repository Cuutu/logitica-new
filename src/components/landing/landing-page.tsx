import { LANDING, siteUrl, LANDING_FAQ } from "@/lib/landing";
import { MarketingShell } from "./marketing-shell";
import { HeroSection } from "./hero-section";
import { ProductSection } from "./product-section";
import { ProductShowcase } from "./product-showcase";
import { IntegrationsSection } from "./integrations-section";
import { HowItWorksSection } from "./how-it-works-section";
import { TrackingLookupSection } from "./tracking-lookup-section";
import { FaqSection } from "./faq-section";
import { OfferSection } from "./offer-section";
import { JsonLd } from "./json-ld";

export function LandingPage() {
  const base = siteUrl();

  return (
    <MarketingShell>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: LANDING.displayName,
              url: base,
              email: LANDING.email,
              sameAs: [],
            },
            {
              "@type": "SoftwareApplication",
              name: LANDING.displayName,
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              url: base,
              description: LANDING.seo.description,
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "ARS",
                description: `Acceso anticipado: ${LANDING.offerMonths} meses sin cargo`,
              },
            },
            {
              "@type": "FAQPage",
              mainEntity: LANDING_FAQ.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.a,
                },
              })),
            },
          ],
        }}
      />

      <main>
        <HeroSection />

        <div className="relative mx-auto max-w-6xl border-t border-white/[0.06] px-5 py-10 sm:px-8 sm:py-12">
          <p className="tukit-body max-w-2xl text-sm leading-relaxed text-white/40 sm:text-[15px]">
            {LANDING.audienceLine}
          </p>
          <p className="tukit-body mt-2 max-w-2xl text-sm leading-relaxed text-white/30">
            {LANDING.audienceAlt}
          </p>
        </div>

        <ProductSection />
        <ProductShowcase />
        <IntegrationsSection />
        <HowItWorksSection />
        <TrackingLookupSection />
        <FaqSection />
        <OfferSection />
      </main>
    </MarketingShell>
  );
}
