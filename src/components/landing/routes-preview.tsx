/** Mock Rutas · Hoy — fiel a /admin/rutas. */
export function RoutesPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-[560px] lg:mx-0 lg:max-w-none"
      aria-hidden="true"
    >
      <div className="absolute -inset-5 rounded-[2.5rem] bg-[#05BA75]/[0.06] blur-[40px]" />

      <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0a0a0a] shadow-[0_28px_70px_rgba(0,0,0,0.5)]">
        <div className="space-y-4 p-4 sm:space-y-5 sm:p-5">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
                Rutas · Hoy
              </p>
              <p className="tukit-display mt-0.5 text-[15px] font-semibold tracking-tight text-white sm:text-base">
                Choferes de hoy
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-white/80">
                <IconWarehouse />
                Depósito
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#05BA75]/35 bg-[#05BA75]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#05BA75]">
                <IconMap />
                Ver mapa
              </span>
            </div>
          </div>

          <p className="text-[12px] text-white/50">
            2 de 2 choferes con ruta asignada
          </p>

          <ul className="space-y-2.5">
            {/* En curso */}
            <li className="group rounded-2xl border border-white/10 bg-white/[0.025] px-3.5 py-3.5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#05BA75]/12 text-[#05BA75]">
                  <IconTruck />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-white">
                        DEMO 01
                      </span>
                      <span className="rounded-full bg-[#05BA75]/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#05BA75]">
                        En curso
                      </span>
                    </div>
                    <IconChevron />
                  </div>
                  <p className="mt-1 text-[11px] text-white/45">
                    13 pendientes
                  </p>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] tabular-nums text-white/50">
                        18 de 31 entregados
                      </p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-[58%] rounded-full bg-[#05BA75]" />
                      </div>
                    </div>
                    <span className="tukit-display w-10 shrink-0 text-right text-sm font-bold tabular-nums text-white">
                      58%
                    </span>
                  </div>
                </div>
              </div>
            </li>

            {/* Finalizada */}
            <li className="rounded-2xl border border-white/10 bg-white/[0.02] px-3.5 py-3.5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/8 text-white/45">
                  <IconTruck />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate text-[13px] font-semibold text-white">
                        DEMO 02
                      </span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/55">
                        Finalizada
                      </span>
                    </div>
                    <IconChevron />
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] tabular-nums text-white/50">
                        9 de 9 entregados
                      </p>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-full rounded-full bg-[#05BA75]" />
                      </div>
                    </div>
                    <span className="tukit-display w-10 shrink-0 text-right text-sm font-bold tabular-nums text-white">
                      100%
                    </span>
                  </div>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function IconWarehouse() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 21V9l9-6 9 6v12"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M7 21v-8h10v8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconMap() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="m9 18-6 3V6l6-3 6 3 6-3v15l-6 3-6-3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M9 3v15M15 6v15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconTruck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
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

function IconChevron() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      className="shrink-0 text-white/30"
      aria-hidden
    >
      <path
        d="m9 6 6 6-6 6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
