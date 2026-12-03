import Image from "next/image";
import Link from "next/link";
import {
  AyudaShell,
  ayudaDisplayFontStyle,
} from "@/components/ayuda/ayuda-shell";
import { GUIAS_KIT, labelCapturas } from "@/lib/onboarding/kit";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Guías de activación | TUKIT",
  description:
    "Tutoriales con capturas reales para activar tu operación logística en TUKIT.",
};

export default function AyudaIndexPage() {
  return (
    <AyudaShell maxWidthClassName="max-w-4xl">
      <div className="space-y-8">
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-wide text-[#05ba75] uppercase">
            Kit de activación
          </p>
          <h1
            className="text-3xl font-semibold tracking-tight text-balance"
            style={ayudaDisplayFontStyle()}
          >
            Guías con capturas reales
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/55">
            Paso a paso con pantallas del panel y de la app del chofer. Empezá
            por la guía que te corresponde.
          </p>
        </div>

        <section
          aria-labelledby="recorrido-recomendado"
          className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 sm:px-5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-[#05ba75]/30 bg-[#05ba75]/10 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#05ba75] uppercase">
              Recorrido recomendado · 5 pasos
            </span>
          </div>
          <h2
            id="recorrido-recomendado"
            className="mt-3 text-lg font-semibold tracking-tight text-white"
            style={ayudaDisplayFontStyle()}
          >
            ¿Es tu primera vez en TUKIT?
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/55">
            Seguí las guías en orden para configurar tu operación y completar
            tu primera entrega.
          </p>
        </section>

        <a
          href="/ayuda/plantilla-envios.csv"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#05ba75]/30 bg-[#05ba75]/[0.08] px-4 py-3 text-sm font-medium text-[#05ba75] transition-colors hover:border-[#05ba75]/50 hover:bg-[#05ba75]/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70"
        >
          <span>Descargar plantilla CSV de envíos</span>
          <span aria-hidden>↓</span>
        </a>

        <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {GUIAS_KIT.map((g, index) => {
            const capturas = g.pasos.filter((p) => p.imagen).length;
            const orden = index + 1;

            return (
              <li key={g.slug} className="min-w-0">
                <Link
                  href={`/ayuda/${g.slug}`}
                  className={cn(
                    "group flex h-full max-h-[300px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]",
                    "motion-safe:transition-[border-color,background-color,box-shadow,transform] motion-safe:duration-200",
                    "hover:border-[#05ba75]/45 hover:bg-white/[0.05] motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[0_8px_24px_-12px_rgba(5,186,117,0.35)]",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1220]",
                  )}
                >
                  {g.cover ? (
                    <div className="relative h-[160px] w-full shrink-0 overflow-hidden bg-black/40">
                      <Image
                        src={g.cover}
                        alt=""
                        fill
                        className="object-cover"
                        style={{
                          objectPosition: g.coverObjectPosition ?? "top",
                        }}
                        sizes="(max-width: 768px) 100vw, 50vw"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0b1220]/95 via-[#0b1220]/40 to-transparent"
                      />
                      <span className="absolute top-3 left-3 flex size-7 items-center justify-center rounded-full border border-white/15 bg-[#0b1220]/75 text-xs font-semibold text-[#05ba75] backdrop-blur-sm">
                        {orden}
                      </span>
                    </div>
                  ) : (
                    <div className="relative flex h-[160px] w-full shrink-0 items-end bg-white/[0.04] px-4 pb-3">
                      <span className="flex size-7 items-center justify-center rounded-full border border-white/15 bg-[#0b1220]/75 text-xs font-semibold text-[#05ba75]">
                        {orden}
                      </span>
                    </div>
                  )}

                  <div className="flex min-h-0 flex-1 items-start justify-between gap-3 px-4 pt-3 pb-4">
                    <div className="min-w-0">
                      <h2 className="text-[15px] leading-snug font-semibold text-balance text-white">
                        {g.titulo}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-sm leading-snug text-white/55">
                        {g.resumen}
                      </p>
                      <p className="mt-2 text-xs text-white/40">
                        {labelCapturas(capturas)} · ~{g.minutos} min
                      </p>
                    </div>
                    <span
                      className="mt-0.5 shrink-0 text-[#05ba75] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                      aria-hidden
                    >
                      →
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </AyudaShell>
  );
}
