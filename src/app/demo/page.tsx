"use client";

import { LANDING } from "@/lib/landing";
import { DemoApp } from "./_components/DemoApp";

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-24 sm:px-6 sm:pt-28">
      <header className="mb-8 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
          Demo interactiva
        </p>
        <h1 className="tukit-display mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          Tu reparto de hoy, en una pantalla.
        </h1>
        <p className="tukit-body mx-auto mt-3 max-w-md text-sm text-white/45">
          Probá la app como admin, chofer o tienda — el comprador solo ve el
          link de seguimiento.
        </p>
      </header>

      <DemoApp />

      <div className="mt-10 text-center">
        <p className="text-sm text-white/40">
          ¿Querés verlo con tus pedidos reales?
        </p>
        <a
          href={LANDING.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="tukit-btn-primary mt-4 inline-flex"
        >
          {LANDING.ctaPrimary}
          <span aria-hidden>→</span>
        </a>
        <p className="mt-3 text-xs text-white/30">{LANDING.trustLine}</p>
      </div>
    </div>
  );
}
