"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  PackageDeliveredIcon,
  SmartPhone01Icon,
  DeliveryTracking01Icon,
  LiveStreaming01Icon,
} from "@hugeicons/core-free-icons";

const modules = [
  {
    title: "Operación",
    body: "Cargá pedidos, armá rutas y mandá a tus choferes. Sin Excel suelto.",
    span: "lg:col-span-2 lg:row-span-2",
    featured: true,
    icon: PackageDeliveredIcon,
  },
  {
    title: "Para el chofer",
    body: "Ve las paradas del día, marca entregado y sube foto si hace falta.",
    span: "",
    featured: false,
    icon: SmartPhone01Icon,
  },
  {
    title: "Seguimiento",
    body: "El cliente abre un link y ve dónde está su pedido. Se cortan las llamadas.",
    span: "",
    featured: false,
    icon: DeliveryTracking01Icon,
  },
  {
    title: "En vivo",
    body: "Sabés qué salió, qué se entregó y qué quedó pendiente — en el momento.",
    span: "lg:col-span-2",
    featured: false,
    icon: LiveStreaming01Icon,
  },
] as const;

export function ProductSection() {
  return (
    <section
      id="producto"
      className="relative overflow-hidden border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-0 h-px w-[70%] -translate-x-1/2 bg-gradient-to-r from-transparent via-[#05BA75]/50 to-transparent" />
        <div className="absolute -left-24 top-40 size-[28rem] rounded-full bg-[#05BA75]/10 blur-[100px]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Producto
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(2.1rem,5vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.04em]">
            Todo lo que necesitás
            <br />
            para operar.{" "}
            <span className="text-white/30">Nada más.</span>
          </h2>
        </div>

        <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[auto_auto]">
          {modules.map((mod) => (
            <li
              key={mod.title}
              className={`tukit-bento group relative overflow-hidden rounded-[1.35rem] border border-white/[0.09] bg-gradient-to-b from-white/[0.055] to-white/[0.015] p-6 transition duration-300 hover:border-[#05BA75]/35 hover:shadow-[0_0_0_1px_rgba(5,186,117,0.12),0_24px_60px_rgba(0,0,0,0.35)] sm:p-7 ${mod.span}`}
            >
              <div className="pointer-events-none absolute -right-8 -top-8 size-32 rounded-full bg-[#05BA75]/0 blur-2xl transition duration-500 group-hover:bg-[#05BA75]/15" />

              <div className="relative flex h-full flex-col">
                <div
                  className={`mb-5 inline-flex items-center justify-center rounded-2xl border border-white/10 bg-black/25 text-[#05BA75] ${
                    mod.featured ? "size-12" : "size-10"
                  }`}
                >
                  <HugeiconsIcon
                    icon={mod.icon}
                    size={mod.featured ? 24 : 20}
                    strokeWidth={1.75}
                    color="currentColor"
                  />
                </div>

                <h3
                  className={`tukit-display font-semibold tracking-tight ${
                    mod.featured
                      ? "text-2xl sm:text-3xl lg:text-4xl"
                      : "text-xl"
                  }`}
                >
                  {mod.title}
                </h3>
                <p
                  className={`tukit-body mt-3 leading-relaxed text-white/50 ${
                    mod.featured
                      ? "max-w-md text-base sm:text-lg"
                      : "text-[15px]"
                  }`}
                >
                  {mod.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
