import Link from "next/link";
import {
  MarketingShell,
  MarketingCtaGroup,
} from "@/components/landing/marketing-shell";
import { OfferSection } from "@/components/landing/offer-section";
import { JsonLd } from "@/components/landing/json-ld";
import { LANDING, siteUrl } from "@/lib/landing";

export type SolutionPageContent = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  problemTitle: string;
  problemBody: string;
  solutionTitle: string;
  solutionBody: string;
  features: { title: string; body: string }[];
  faqs: { q: string; a: string }[];
};

export function SolutionPage({ content }: { content: SolutionPageContent }) {
  const url = `${siteUrl()}/${content.slug}`;

  return (
    <MarketingShell navMode="page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              name: content.title,
              description: content.description,
              url,
              isPartOf: { "@type": "WebSite", name: LANDING.displayName },
            },
            {
              "@type": "FAQPage",
              mainEntity: content.faqs.map((item) => ({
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
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-28 sm:px-8 sm:pt-32">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            {content.eyebrow}
          </p>
          <h1 className="tukit-display mt-4 max-w-3xl text-[clamp(2.1rem,5vw,3.5rem)] font-bold leading-[1.05] tracking-[-0.04em]">
            {content.title}
          </h1>
          <p className="tukit-body mt-5 max-w-2xl text-base leading-relaxed text-white/50 sm:text-lg">
            {content.description}
          </p>
          <MarketingCtaGroup className="mt-8" secondaryHref="/#como-funciona" />
        </section>

        <section className="border-t border-white/[0.06] py-20">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-2">
            <div>
              <h2 className="tukit-display text-2xl font-semibold tracking-tight sm:text-3xl">
                {content.problemTitle}
              </h2>
              <p className="tukit-body mt-4 text-[15px] leading-relaxed text-white/50">
                {content.problemBody}
              </p>
            </div>
            <div>
              <h2 className="tukit-display text-2xl font-semibold tracking-tight sm:text-3xl">
                {content.solutionTitle}
              </h2>
              <p className="tukit-body mt-4 text-[15px] leading-relaxed text-white/50">
                {content.solutionBody}
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <h2 className="tukit-display text-[clamp(1.75rem,4vw,2.5rem)] font-bold tracking-tight">
              Funcionalidades
            </h2>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {content.features.map((f) => (
                <li
                  key={f.title}
                  className="rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6"
                >
                  <h3 className="tukit-display text-lg font-semibold tracking-tight">
                    {f.title}
                  </h3>
                  <p className="tukit-body mt-3 text-sm leading-relaxed text-white/50">
                    {f.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="border-t border-white/[0.06] py-20">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="tukit-display text-center text-[clamp(1.75rem,4vw,2.5rem)] font-bold tracking-tight">
              Preguntas frecuentes
            </h2>
            <div className="mt-10 space-y-3">
              {content.faqs.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-white/[0.09] bg-white/[0.03] open:border-[#05BA75]/25"
                >
                  <summary className="tukit-display cursor-pointer list-none px-5 py-4 text-left text-[15px] font-semibold tracking-tight marker:content-none [&::-webkit-details-marker]:hidden">
                    <span className="flex items-start justify-between gap-4">
                      <span>{item.q}</span>
                      <span className="text-white/35 transition group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="tukit-body border-t border-white/[0.06] px-5 py-4 text-sm leading-relaxed text-white/50">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
            <p className="mt-8 text-center text-sm text-white/35">
              Más respuestas en la{" "}
              <Link href="/#faq" className="text-[#05BA75]">
                FAQ general
              </Link>
              .
            </p>
          </div>
        </section>

        <OfferSection />
      </main>
    </MarketingShell>
  );
}
