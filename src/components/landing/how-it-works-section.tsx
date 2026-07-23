"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  InboxDownloadIcon,
  Route01Icon,
  DeliveryTruck01Icon,
  DeliveryTracking01Icon,
  DashboardSquare01Icon,
} from "@hugeicons/core-free-icons";

const flow = [
  {
    step: "01",
    title: "Entran los envíos",
    body: "Tiendanube, Mercado Libre, CSV o manual.",
    icon: InboxDownloadIcon,
  },
  {
    step: "02",
    title: "Armás las rutas",
    body: "Agrupás, asignás choferes y salís ordenado.",
    icon: Route01Icon,
  },
  {
    step: "03",
    title: "El chofer entrega",
    body: "Paradas, entregado, evidencia y problemas.",
    icon: DeliveryTruck01Icon,
  },
  {
    step: "04",
    title: "El cliente sigue",
    body: "Tracking público. Menos WhatsApp.",
    icon: DeliveryTracking01Icon,
  },
  {
    step: "05",
    title: "Vos controlás",
    body: "Panel en vivo. Sabés dónde está todo.",
    icon: DashboardSquare01Icon,
  },
] as const;

export function HowItWorksSection() {
  return (
    <section
      id="como-funciona"
      className="relative flex min-h-dvh flex-col justify-center overflow-hidden border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#05BA75]/40 to-transparent" />
        <div className="absolute left-1/2 top-1/2 h-[30rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#05BA75]/[0.06] blur-[120px]" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <header className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Cómo funciona
          </p>
          <h2 className="tukit-display mt-3 text-[clamp(1.95rem,6vw,3.25rem)] font-bold leading-[1.03] tracking-[-0.04em]">
            Del pedido a la entrega.{" "}
            <span className="text-white/30">Sin complicaciones.</span>
          </h2>
          <p className="tukit-body mt-4 text-[15px] leading-relaxed text-white/40">
            Importás, armás rutas, entregás y seguís — todo en un solo flujo.
          </p>
        </header>

        {/* ===== Desktop ===== */}
        <div className="mt-16 hidden md:block">
          {/* route line with stops */}
          <div className="relative mx-[10%] mb-10 h-12">
            <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-[#05BA75]/0 via-[#05BA75]/50 to-[#05BA75]/0" />
            <div className="tukit-route-dash absolute left-[3%] right-[3%] top-1/2 h-px -translate-y-1/2" />
            <div className="absolute inset-0 flex items-center justify-between">
              {flow.map((item, index) => (
                <div key={item.step} className="relative flex flex-col items-center">
                  {index === flow.length - 1 ? (
                    <span className="relative grid size-12 place-items-center">
                      <span className="absolute inset-0 rounded-full bg-[#05BA75]/20 blur-md" />
                      <span className="tukit-display relative grid size-10 place-items-center rounded-full bg-[#05BA75] text-xs font-bold text-black shadow-[0_0_24px_rgba(5,186,117,0.5)]">
                        {item.step}
                      </span>
                    </span>
                  ) : (
                    <span className="tukit-display grid size-10 place-items-center rounded-full border border-[#05BA75]/40 bg-[#050505] text-xs font-semibold text-[#05BA75] shadow-[0_0_0_6px_#050505]">
                      {item.step}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <ol className="grid grid-cols-5 gap-4">
            {flow.map((item) => (
              <li key={item.step}>
                <article className="tukit-bento group relative flex h-full flex-col items-center rounded-[1.35rem] border border-white/[0.09] bg-gradient-to-b from-white/[0.05] to-white/[0.012] px-5 py-7 text-center transition duration-300 hover:-translate-y-1.5 hover:border-[#05BA75]/40 hover:shadow-[0_0_0_1px_rgba(5,186,117,0.15),0_28px_70px_rgba(0,0,0,0.5)]">
                  <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                  <span className="grid size-12 place-items-center rounded-2xl border border-[#05BA75]/25 bg-[#05BA75]/10 text-[#05BA75] transition duration-300 group-hover:scale-105 group-hover:border-[#05BA75]/60 group-hover:bg-[#05BA75] group-hover:text-black group-hover:shadow-[0_8px_28px_rgba(5,186,117,0.35)]">
                    <HugeiconsIcon
                      icon={item.icon}
                      size={22}
                      strokeWidth={1.75}
                      color="currentColor"
                    />
                  </span>

                  <h3 className="tukit-display mt-5 text-[1.05rem] font-semibold leading-snug tracking-tight">
                    {item.title}
                  </h3>
                  <p className="tukit-body mt-2 text-[13px] leading-relaxed text-white/45">
                    {item.body}
                  </p>
                </article>
              </li>
            ))}
          </ol>
        </div>

        {/* ===== Mobile: vertical route ===== */}
        <ol className="relative mt-10 md:hidden">
          <div
            aria-hidden
            className="absolute bottom-6 left-[1.35rem] top-2 w-0 border-l-2 border-dashed border-[#05BA75]/30"
          />
          {flow.map((item, index) => (
            <li key={item.step} className="relative flex gap-4 pb-5 last:pb-0">
              <span className="relative z-10 mt-1 grid size-11 shrink-0 place-items-center rounded-2xl border border-[#05BA75]/30 bg-[#0A0F0C] text-[#05BA75] shadow-[0_0_0_5px_#050505]">
                <HugeiconsIcon
                  icon={item.icon}
                  size={20}
                  strokeWidth={1.75}
                  color="currentColor"
                />
              </span>

              <article className="min-w-0 flex-1 rounded-2xl border border-white/[0.09] bg-white/[0.03] px-4 py-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="tukit-display text-base font-semibold tracking-tight">
                    {item.title}
                  </h3>
                  <span className="tukit-display text-xs font-semibold text-[#05BA75]/70">
                    {item.step}
                  </span>
                </div>
                <p className="tukit-body mt-1 text-[13px] leading-relaxed text-white/45">
                  {item.body}
                </p>
              </article>

              {index === flow.length - 1 ? (
                <span
                  aria-hidden
                  className="absolute -bottom-1 left-[1.05rem] size-2.5 rounded-full bg-[#05BA75]"
                />
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
