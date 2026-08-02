import type { ReactNode } from "react";
import { LANDING, LANDING_FEATURES, type LandingFeaturePreview } from "@/lib/landing";
import { OpsDayPreview } from "./ops-day-preview";
import { RoutesPreview } from "./routes-preview";
import { AsignacionPreview } from "./asignacion-preview";
import { ChoferPreview } from "./chofer-preview";
import { TrackingPreview } from "./tracking-preview";
import { LiquidacionPreview } from "./liquidacion-preview";
import { EtiquetasPreview } from "./etiquetas-preview";

const PREVIEW_BY_ID: Record<LandingFeaturePreview, () => ReactNode> = {
  ops: () => <OpsDayPreview />,
  routes: () => <RoutesPreview />,
  asignacion: () => <AsignacionPreview />,
  chofer: () => <ChoferPreview />,
  tracking: () => <TrackingPreview />,
  liquidacion: () => <LiquidacionPreview />,
  etiquetas: () => <EtiquetasPreview />,
};

export function FeaturesShowcase() {
  const { featuresIntro } = LANDING;

  let availableIndex = 0;

  return (
    <section
      id="producto"
      className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#05BA75]/30 to-transparent" />
        <div className="absolute -left-24 top-40 size-[22rem] rounded-full bg-[#05BA75]/[0.05] blur-[90px]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            {featuresIntro.eyebrow}
          </p>
          <h2 className="tukit-display mt-3 text-[clamp(2rem,4.8vw,3.25rem)] font-bold leading-[1.08] tracking-[-0.04em] text-white">
            {featuresIntro.title}{" "}
            <span className="text-[#05BA75]">{featuresIntro.titleAccent}</span>
          </h2>
          <p className="tukit-body mt-4 max-w-xl text-[15px] leading-relaxed text-white/60 sm:text-base">
            {featuresIntro.description}
          </p>
        </div>

        <ul className="mt-10 space-y-20 sm:mt-12 sm:space-y-28">
          {LANDING_FEATURES.map((feature, index) => {
            const Preview = PREVIEW_BY_ID[feature.preview];
            const isRoadmap = "roadmap" in feature && feature.roadmap === true;
            if (!isRoadmap) availableIndex += 1;
            const reverse = index % 2 === 1;
            const isAsignacion = feature.id === "asignacion";
            const isOps = feature.id === "ops";
            const isRoutes = feature.id === "routes";
            const isChofer = feature.id === "chofer";
            const isTracking = feature.id === "tracking";
            const eyebrow =
              "eyebrow" in feature && feature.eyebrow
                ? feature.eyebrow
                : String(availableIndex).padStart(2, "0");
            const bodySecondary =
              "bodySecondary" in feature ? feature.bodySecondary : null;

            return (
              <li
                key={feature.id}
                className={`tukit-enter grid items-center gap-8 sm:gap-10 lg:grid-cols-2 ${
                  isRoadmap
                    ? "relative rounded-3xl border border-dashed border-white/15 bg-white/[0.015] px-4 py-8 sm:px-6 sm:py-10 lg:gap-12"
                    : isRoutes || isChofer
                      ? "lg:gap-14 xl:gap-16"
                      : isOps || isAsignacion || isTracking
                        ? "lg:gap-8 xl:gap-10"
                        : "lg:gap-14"
                } ${reverse ? "lg:[&>*:first-child]:order-2" : ""}`}
              >
                {isRoadmap ? (
                  <div
                    className="pointer-events-none absolute -inset-px rounded-3xl bg-[radial-gradient(ellipse_at_70%_40%,rgba(5,186,117,0.07),transparent_55%)]"
                    aria-hidden
                  />
                ) : null}

                <div
                  className={`relative min-w-0 ${
                    isAsignacion || isOps || isRoutes || isChofer || isTracking
                      ? "max-w-[28rem] lg:justify-self-start"
                      : ""
                  } ${isRoutes || isChofer ? "lg:pl-2 xl:pl-4" : ""}`}
                >
                  {isRoadmap ? (
                    <span className="inline-flex items-center rounded-full border border-white/18 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70">
                      {eyebrow}
                    </span>
                  ) : (
                    <p
                      className={`tukit-display text-[11px] font-semibold tracking-[0.2em] text-[#05BA75]/80 ${
                        isAsignacion ||
                        isOps ||
                        isRoutes ||
                        isChofer ||
                        isTracking
                          ? "leading-none"
                          : ""
                      }`}
                    >
                      {eyebrow}
                    </p>
                  )}
                  <h3
                    className={`tukit-display font-bold leading-[1.08] tracking-[-0.03em] ${
                      isRoadmap
                        ? "mt-3 text-[clamp(1.55rem,3.5vw,2.35rem)] text-white"
                        : isOps || isRoutes || isChofer || isTracking
                          ? "mt-1.5 text-[clamp(1.6rem,3.5vw,2.4rem)]"
                          : isAsignacion
                            ? "mt-2.5 text-[clamp(1.65rem,3.6vw,2.45rem)]"
                            : "mt-3 text-[clamp(1.55rem,3.5vw,2.35rem)]"
                    }`}
                  >
                    {isChofer &&
                    "titleLine2" in feature &&
                    feature.titleLine2 ? (
                      <>
                        <span className="block">{feature.title}</span>
                        <span className="block">{feature.titleLine2}</span>
                      </>
                    ) : (
                      feature.title
                    )}
                  </h3>
                  <p
                    className={`tukit-body mt-3 max-w-md text-[15px] leading-relaxed sm:mt-4 sm:text-base ${
                      isRoadmap
                        ? "text-white/60"
                        : isAsignacion ||
                            isOps ||
                            isRoutes ||
                            isChofer ||
                            isTracking
                          ? "text-white/65"
                          : "text-white/50"
                    }`}
                  >
                    {feature.body}
                  </p>
                  {bodySecondary ? (
                    <p className="tukit-body mt-3 max-w-md text-[14px] leading-relaxed text-white/45 sm:text-[15px]">
                      {bodySecondary}
                    </p>
                  ) : null}
                </div>

                <div
                  className={`relative mx-auto w-full min-w-0 ${
                    isRoadmap
                      ? "max-w-md sm:max-w-lg lg:mx-0 lg:max-w-none"
                      : isTracking
                        ? "max-w-md lg:mx-0"
                        : isChofer
                          ? "flex justify-center lg:justify-start"
                          : isRoutes
                            ? "max-w-xl sm:max-w-none lg:mx-0 lg:origin-left lg:scale-[1.06] lg:pr-2"
                            : isOps
                              ? "max-w-xl scale-[1.04] sm:scale-[1.08] lg:mx-0 lg:max-w-none lg:origin-right lg:scale-[1.12]"
                              : isAsignacion
                                ? "max-w-xl scale-100 sm:max-w-none lg:mx-0"
                                : "max-w-md scale-[0.92] sm:scale-100 lg:mx-0 lg:max-w-none"
                  }`}
                >
                  {Preview()}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
