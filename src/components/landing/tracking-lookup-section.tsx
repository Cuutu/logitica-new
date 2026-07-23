"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PackageSearch, Loader2 } from "lucide-react";

export function TrackingLookupSection() {
  const router = useRouter();
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      try {
        const res = await fetch("/api/seguimiento/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          setError(data.error || "No encontramos ese código.");
          return;
        }
        router.push(data.url);
      } catch {
        setError("No se pudo consultar. Probá de nuevo.");
      }
    });
  }

  return (
    <section
      id="seguimiento"
      className="border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-12">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#05BA75]">
              Destinatarios
            </p>
            <h2 className="tukit-display mt-3 text-[clamp(1.75rem,4vw,2.5rem)] font-bold leading-[1.08] tracking-tight text-white">
              Seguimiento del pedido
            </h2>
            <p className="tukit-body mt-3 max-w-md text-sm leading-relaxed text-white/45 sm:text-base">
              Poné el código que te llegó por WhatsApp o mail y mirá dónde está
              tu envío.
            </p>
          </div>

          <div className="rounded-[1.5rem] border border-white/12 bg-white/[0.04] p-4 shadow-[0_24px_60px_-36px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-5">
            <form onSubmit={onLookup} className="space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.16em] text-white/35">
                  Código o link
                </span>
                <div className="relative">
                  <PackageSearch
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/30"
                    aria-hidden
                  />
                  <input
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Ej. DRCW3XNV o pegá el link"
                    autoComplete="off"
                    className="w-full rounded-xl border border-white/12 bg-black/40 py-3 pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#05BA75]/50"
                    required
                  />
                </div>
              </label>
              <button
                type="submit"
                disabled={pending || !codigo.trim()}
                className="tukit-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold disabled:opacity-50"
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : null}
                Seguimiento
              </button>
            </form>

            {error ? (
              <p className="mt-3 text-sm text-red-300/90" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
