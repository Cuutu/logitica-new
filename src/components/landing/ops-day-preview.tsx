/** Mock Inicio admin — bloque Producto 01 (fiel a la UI real). */
export function OpsDayPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-[560px] lg:mx-0 lg:max-w-none"
      aria-hidden="true"
    >
      <div className="absolute -inset-5 rounded-[2.5rem] bg-[#05BA75]/[0.06] blur-[40px]" />

      <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0a0a0a] shadow-[0_28px_70px_rgba(0,0,0,0.5)]">
        <div className="space-y-4 p-4 sm:space-y-5 sm:p-5">
          {/* Header + actions */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="tukit-display text-[clamp(1.15rem,2.5vw,1.45rem)] font-semibold tracking-tight text-white">
                Hola, Logistica Demo
              </p>
              <p className="mt-1 text-[12px] leading-snug text-white/50 sm:text-[13px]">
                Tu operación de hoy, en un solo lugar.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 sm:justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/18 px-2.5 py-1.5 text-[11px] font-medium text-white/80">
                <IconSheet />
                Excel
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/18 px-2.5 py-1.5 text-[11px] font-medium text-white/80">
                <IconImage />
                Captura
              </span>
              <span className="inline-flex items-center rounded-full bg-[#05BA75] px-3 py-1.5 text-[11px] font-semibold text-black">
                Nuevo envío
              </span>
            </div>
          </div>

          {/* Search */}
          <div className="flex h-11 items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 sm:h-12">
            <IconSearch />
            <span className="text-[12px] text-white/40 sm:text-[13px]">
              Teléfono, tienda, chofer…
            </span>
          </div>

          {/* KPI cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            <KpiCard
              label="No asignado"
              value="0"
              labelClass="text-slate-300"
              dotClass="bg-slate-400"
            />
            <KpiCard
              label="En camino"
              value="13"
              labelClass="text-amber-300"
              dotClass="bg-amber-500"
            />
            <KpiCard
              label="Entregado"
              value="27"
              labelClass="text-emerald-300"
              dotClass="bg-emerald-500"
            />
          </div>

          {/* Choferes hoy */}
          <div>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                <IconTruck />
                Choferes hoy (2)
              </p>
              <span className="text-[11px] font-medium text-[#05BA75]">
                Ver mapa
              </span>
            </div>

            <ul className="space-y-2">
              <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-white">
                        DEMO 01
                      </span>
                      <span className="rounded-full bg-[#05BA75]/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#05BA75]">
                        En curso
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-white/45">
                      18/31 entregados · 13 en camino
                    </p>
                  </div>
                  <span className="tukit-display text-base font-bold tabular-nums text-white">
                    58%
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-[58%] rounded-full bg-amber-500" />
                </div>
              </li>

              <li className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-white">
                        DEMO 02
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/55">
                        Finalizada
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-white/45">
                      9/9 entregados
                    </p>
                  </div>
                  <span className="tukit-display text-base font-bold tabular-nums text-white">
                    100%
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full rounded-full bg-[#05BA75]" />
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  labelClass,
  dotClass,
}: {
  label: string;
  value: string;
  labelClass: string;
  dotClass: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 sm:p-3.5">
      <div className="flex items-start justify-between gap-1">
        <p
          className={`truncate text-[9px] font-medium uppercase tracking-wide sm:text-[10px] ${labelClass}`}
        >
          {label}
        </p>
        <span className={`mt-0.5 size-1.5 shrink-0 rounded-full sm:size-2 ${dotClass}`} />
      </div>
      <p className="tukit-display mt-1.5 text-xl font-bold tabular-nums text-white sm:mt-2 sm:text-3xl">
        {value}
      </p>
    </div>
  );
}

function IconSheet() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M14 2v6h6M8 13h8M8 17h8M8 9h2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconImage() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
      <path
        d="m21 15-4.5-4.5L7 20"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 text-white/40"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="m20 20-3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconTruck() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      className="text-white/45"
      aria-hidden
    >
      <path
        d="M1 7h13v10H1V7Zm13 3h4l3 3v4h-7V10Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="5.5" cy="18.5" r="1.5" fill="currentColor" />
      <circle cx="16.5" cy="18.5" r="1.5" fill="currentColor" />
    </svg>
  );
}
