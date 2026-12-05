import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AyudaShell,
  ayudaDisplayFontStyle,
} from "@/components/ayuda/ayuda-shell";
import {
  GUIA_AUDIENCIA_ANCLA,
  GUIA_AUDIENCIA_LABEL,
  guiaAyudaBySlug,
  todosLosSlugsAyuda,
} from "@/lib/onboarding/kit";

export function generateStaticParams() {
  return todosLosSlugsAyuda().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const found = guiaAyudaBySlug(slug);
  if (!found) return { title: "Guía | TUKIT" };
  return {
    title: `${found.guia.titulo} | TUKIT`,
    description: found.guia.resumen,
  };
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1220]";

export default async function GuiaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const found = guiaAyudaBySlug(slug);
  if (!found) notFound();
  const { guia, audiencia, siguiente: next } = found;
  const indiceHref = `/ayuda#${GUIA_AUDIENCIA_ANCLA[audiencia]}`;

  return (
    <AyudaShell
      maxWidthClassName="max-w-2xl"
      navEnd={
        <Link
          href={indiceHref}
          className={`rounded-lg px-2 py-1.5 text-sm text-white/60 transition-colors hover:text-[#05ba75] ${focusRing}`}
        >
          Todas las guías
        </Link>
      }
    >
      <div className="space-y-8">
        <div className="space-y-2">
          <p className="text-xs text-white/40">
            <span className="font-medium text-[#05ba75]">
              {GUIA_AUDIENCIA_LABEL[audiencia]}
            </span>{" "}
            · ~{guia.minutos} min
          </p>
          <h1
            className="text-3xl font-semibold tracking-tight text-balance"
            style={ayudaDisplayFontStyle()}
          >
            {guia.titulo}
          </h1>
          <p className="text-sm leading-relaxed text-white/55">{guia.resumen}</p>
        </div>

        <ol className="space-y-6">
          {guia.pasos.map((paso, i) => (
            <li
              key={`${i}-${paso.titulo ?? paso.texto.slice(0, 24)}`}
              className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
            >
              <div className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#05ba75]/15 text-sm font-semibold text-[#05ba75]">
                  {i + 1}
                </span>
                <div className="min-w-0 space-y-2 pt-0.5">
                  {paso.titulo ? (
                    <h2 className="text-sm font-semibold text-white">
                      {paso.titulo}
                    </h2>
                  ) : null}
                  <p className="text-sm leading-relaxed text-white/85">
                    {paso.texto}
                  </p>
                  {paso.confirmacion ? (
                    <p className="rounded-lg border border-[#05ba75]/25 bg-[#05ba75]/10 px-3 py-2 text-xs leading-relaxed text-[#05ba75]">
                      {paso.confirmacion}
                    </p>
                  ) : null}
                  {paso.ctaLabel && paso.ctaHref ? (
                    <a
                      href={paso.ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex h-10 items-center rounded-xl border border-white/15 px-4 text-sm text-white/75 transition-colors hover:border-[#05ba75]/40 hover:bg-white/5 hover:text-white ${focusRing}`}
                    >
                      {paso.ctaLabel}
                    </a>
                  ) : null}
                </div>
              </div>
              {paso.imagen ? (
                <figure className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
                  <Image
                    src={paso.imagen}
                    alt={paso.caption ?? paso.texto}
                    width={1200}
                    height={800}
                    className="h-auto w-full object-contain"
                    sizes="(max-width: 672px) 100vw, 672px"
                  />
                  {paso.caption ? (
                    <figcaption className="border-t border-white/10 px-3 py-2 text-xs text-white/45">
                      {paso.caption}
                    </figcaption>
                  ) : null}
                </figure>
              ) : null}
            </li>
          ))}
        </ol>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Link
              href={guia.ctaHref}
              className={`inline-flex h-11 items-center rounded-xl bg-[#05ba75] px-5 text-sm font-semibold text-[#04160f] transition-colors hover:bg-[#04a568] ${focusRing}`}
            >
              {guia.ctaLabel}
            </Link>
            <Link
              href={indiceHref}
              className={`inline-flex h-11 items-center rounded-xl border border-white/15 px-5 text-sm text-white/70 transition-colors hover:bg-white/5 ${focusRing}`}
            >
              Ver más guías
            </Link>
          </div>

          {next ? (
            <Link
              href={`/ayuda/${next.slug}`}
              className={`group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 motion-safe:transition-[border-color,background-color] hover:border-[#05ba75]/40 hover:bg-white/[0.05] ${focusRing}`}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-wide text-[#05ba75] uppercase">
                  Siguiente guía
                </p>
                <p className="mt-0.5 truncate text-sm font-medium text-white group-hover:text-[#05ba75]">
                  {next.titulo}
                </p>
              </div>
              <span className="shrink-0 text-[#05ba75]" aria-hidden>
                →
              </span>
            </Link>
          ) : (
            <Link
              href={indiceHref}
              className={`block rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white/60 transition-colors hover:border-[#05ba75]/40 hover:text-[#05ba75] ${focusRing}`}
            >
              Listo — volvé al índice de guías
            </Link>
          )}
        </div>
      </div>
    </AyudaShell>
  );
}
