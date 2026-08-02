import { LANDING, siteUrl, LANDING_FAQ } from "@/lib/landing";
import { MarketingShell } from "./marketing-shell";
import { HeroSection } from "./hero-section";
import { FeaturesShowcase } from "./features-showcase";
import { SupportSection } from "./support-section";
import { PainSection } from "./pain-section";
import { IntegrationsSection } from "./integrations-section";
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
                priceCurrency: "ARS",
                description:
                  "Propuesta según volumen de paquetes y necesidades de la operación.",
                availability: "https://schema.org/OnlineOnly",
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

        <FeaturesShowcase />
        <SupportSection />
        <PainSection />
        <IntegrationsSection />
        <TrackingLookupSection />
        <FaqSection />
        <OfferSection />
      </main>
    </MarketingShell>
  );
}
