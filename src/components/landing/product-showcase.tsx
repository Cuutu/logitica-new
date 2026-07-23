import { PRODUCT_SHOTS } from "@/lib/landing";
import { ProductPreview } from "./product-preview";
import { ChoferPreview } from "./chofer-preview";
import { TrackingPreview } from "./tracking-preview";

const shots = {
  ops: ProductPreview,
  routes: ChoferPreview,
  tracking: TrackingPreview,
} as const;

export function ProductShowcase() {
  return (
    <section
      id="capturas"
      className="relative border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Producto real
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em]">
            Todo tu reparto,{" "}
            <span className="text-white/30">en un solo lugar.</span>
          </h2>
        </div>

        <div className="mt-16 space-y-20 sm:space-y-28">
          {PRODUCT_SHOTS.map((shot, index) => {
            const Visual = shots[shot.id as keyof typeof shots];
            const reverse = index % 2 === 1;

            return (
              <div
                key={shot.id}
                className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
              >
                <div className={reverse ? "lg:order-2" : undefined}>
                  <h3 className="tukit-display text-2xl font-semibold tracking-tight sm:text-3xl">
                    {shot.title}
                  </h3>
                  <p className="tukit-body mt-4 max-w-md text-base leading-relaxed text-white/50">
                    {shot.body}
                  </p>
                </div>
                <div
                  className={`flex justify-center lg:justify-start ${
                    reverse ? "lg:order-1" : ""
                  }`}
                >
                  <Visual />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
