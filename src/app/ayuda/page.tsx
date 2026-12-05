import Image from "next/image";
import Link from "next/link";
import {
  AyudaShell,
  ayudaDisplayFontStyle,
} from "@/components/ayuda/ayuda-shell";
import {
  GUIAS_KIT,
  GUIAS_TIENDA,
  GUIA_AUDIENCIA_ANCLA,
  GUIA_AUDIENCIA_LABEL,
  PLANTILLA_CSV_PATH,
  PLANTILLA_TIENDA_CSV_PATH,
  labelCapturas,
  type GuiaKit,
  type GuiaTienda,
} from "@/lib/onboarding/kit";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "Guías y ayuda | TUKIT",
  description:
    "Guías paso a paso para logísticas y para tiendas: activar la operación, cargar envíos, importar Excel, conectar tu tienda y más.",
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1220]";

function GuiaCard({
  guia,
  orden,
}: {
  guia: GuiaKit | GuiaTienda;
  orden: number;
}) {
  const capturas = guia.pasos.filter((p) => p.imagen).length;
  const detalle =
    capturas > 0
      ? labelCapturas(capturas)
      : `${guia.pasos.length} pasos`;

  return (
    <li className="min-w-0">
      <Link
        href={`/ayuda/${guia.slug}`}
        className={cn(
          "group flex h-full max-h-[300px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]",
          "motion-safe:transition-[border-color,background-color,box-shadow,transform] motion-safe:duration-200",
          "hover:border-[#05ba75]/45 hover:bg-white/[0.05] motion-safe:hover:-translate-y-0.5 motion-safe:hover:shadow-[0_8px_24px_-12px_rgba(5,186,117,0.35)]",
          focusRing,
        )}
      >
        {guia.cover ? (
          <div className="relative h-[160px] w-full shrink-0 overflow-hidden bg-black/40">
            <Image
              src={guia.cover}
              alt=""
              fill
              className="object-cover"
              style={{ objectPosition: guia.coverObjectPosition ?? "top" }}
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
          <div className="px-4 pt-4">
            <span className="flex size-7 items-center justify-center rounded-full border border-white/15 bg-[#0b1220]/75 text-xs font-semibold text-[#05ba75]">
              {orden}
            </span>
          </div>
        )}

        <div className="flex min-h-0 flex-1 items-start justify-between gap-3 px-4 pt-3 pb-4">
          <div className="min-w-0">
            <h3 className="text-[15px] leading-snug font-semibold text-balance text-white">
              {guia.titulo}
            </h3>
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-white/55">
              {guia.resumen}
            </p>
            <p className="mt-2 text-xs text-white/40">
              {detalle} · ~{guia.minutos} min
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
}

function PlantillaLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      href={href}
      download
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-[#05ba75]/30 bg-[#05ba75]/[0.08] px-4 py-3 text-sm font-medium text-[#05ba75] transition-colors hover:border-[#05ba75]/50 hover:bg-[#05ba75]/12",
        focusRing,
      )}
    >
      <span>{label}</span>
      <span aria-hidden>↓</span>
    </a>
  );
}

export default function AyudaIndexPage() {
  const anclaLogistica = GUIA_AUDIENCIA_ANCLA.logistica;
  const anclaTienda = GUIA_AUDIENCIA_ANCLA.tienda;

  return (
    <AyudaShell maxWidthClassName="max-w-4xl">
      <div className="space-y-10">
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-wide text-[#05ba75] uppercase">
            Centro de ayuda
          </p>
          <h1
            className="text-3xl font-semibold tracking-tight text-balance"
            style={ayudaDisplayFontStyle()}
          >
            Guías paso a paso
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-white/55">
            Elegí las guías según cómo usás TUKIT: si repartís envíos o si sos
            una tienda que le manda pedidos a una logística.
          </p>
          <nav
            aria-label="Tipo de guía"
            className="flex flex-wrap gap-2 pt-2"
          >
            <a
              href={`#${anclaLogistica}`}
              className={cn(
                "rounded-full border border-white/15 px-3 py-1.5 text-sm text-white/75 transition-colors hover:border-[#05ba75]/40 hover:text-white",
                focusRing,
              )}
            >
              {GUIA_AUDIENCIA_LABEL.logistica}
            </a>
            <a
              href={`#${anclaTienda}`}
              className={cn(
                "rounded-full border border-white/15 px-3 py-1.5 text-sm text-white/75 transition-colors hover:border-[#05ba75]/40 hover:text-white",
                focusRing,
              )}
            >
              {GUIA_AUDIENCIA_LABEL.tienda}
            </a>
          </nav>
        </div>

        <section
          id={anclaLogistica}
          aria-labelledby="titulo-logisticas"
          className="scroll-mt-6 space-y-6"
        >
          <div className="space-y-1.5">
            <h2
              id="titulo-logisticas"
              className="text-xl font-semibold tracking-tight"
              style={ayudaDisplayFontStyle()}
            >
              {GUIA_AUDIENCIA_LABEL.logistica}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-white/55">
              Con capturas del panel y de la app del chofer.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4 sm:px-5">
            <span className="inline-flex items-center rounded-md border border-[#05ba75]/30 bg-[#05ba75]/10 px-2 py-0.5 text-[11px] font-medium tracking-wide text-[#05ba75] uppercase">
              Recorrido recomendado · {GUIAS_KIT.length} pasos
            </span>
            <h3
              className="mt-3 text-lg font-semibold tracking-tight text-white"
              style={ayudaDisplayFontStyle()}
            >
              ¿Es tu primera vez en TUKIT?
            </h3>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/55">
              Seguí las guías en orden para configurar tu operación y completar
              tu primera entrega.
            </p>
          </div>

          <PlantillaLink
            href={PLANTILLA_CSV_PATH}
            label="Descargar plantilla CSV de envíos (panel de la logística)"
          />

          <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {GUIAS_KIT.map((g, index) => (
              <GuiaCard key={g.slug} guia={g} orden={index + 1} />
            ))}
          </ol>
        </section>

        <section
          id={anclaTienda}
          aria-labelledby="titulo-tiendas"
          className="scroll-mt-6 space-y-6 border-t border-white/10 pt-10"
        >
          <div className="space-y-1.5">
            <h2
              id="titulo-tiendas"
              className="text-xl font-semibold tracking-tight"
              style={ayudaDisplayFontStyle()}
            >
              {GUIA_AUDIENCIA_LABEL.tienda}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-white/55">
              ¿Vendés y una logística te hace los envíos con TUKIT? Estas guías
              son para el portal de tu tienda.
            </p>
          </div>

          <PlantillaLink
            href={PLANTILLA_TIENDA_CSV_PATH}
            label="Descargar plantilla CSV de envíos para tiendas"
          />

          <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {GUIAS_TIENDA.map((g, index) => (
              <GuiaCard key={g.slug} guia={g} orden={index + 1} />
            ))}
          </ol>
        </section>
      </div>
    </AyudaShell>
  );
}
