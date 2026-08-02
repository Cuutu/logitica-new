/** Mock app chofer — jornada compacta (fiel a /chofer). */
export function ChoferPreview() {
  return (
    <div
      className="relative mx-auto w-[min(100%,276px)]"
      aria-hidden="true"
    >
      <div className="absolute -inset-4 rounded-[2.75rem] bg-[#05BA75]/[0.06] blur-[32px]" />

      <div className="relative overflow-hidden rounded-[1.85rem] border border-white/14 bg-[#0a0a0a] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
        <div className="relative flex h-[500px] flex-col overflow-hidden rounded-[1.4rem] border border-white/[0.07] bg-[#050505] sm:h-[515px]">
          {/* Dynamic Island */}
          <div className="absolute left-1/2 top-2 z-20 h-3 w-[68px] -translate-x-1/2 rounded-full bg-black" />

          {/* Offline strip — sutil */}
          <div className="relative z-10 flex items-center justify-center gap-1.5 border-b border-white/[0.06] bg-[#0c0c0c] px-3 py-1.5 pt-6">
            <span className="size-1.5 rounded-full bg-orange-400/80" />
            <p className="text-[10px] font-medium text-white/50">
              Sin conexión · cambios guardados
            </p>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3.5 pb-4 pt-3.5">
            {/* Header */}
            <div className="mb-3.5 flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-[#05BA75] text-black">
                  <IconPackage />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45">
                    Jornada de hoy
                  </p>
                  <p className="tukit-display truncate text-[16px] font-bold leading-tight text-white">
                    Hola, jose
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#05BA75]/25 bg-[#05BA75]/10 px-2.5 py-1 text-[10px] font-semibold text-[#05BA75]">
                <IconRoute />
                En recorrido
              </span>
            </div>

            {/* Progress */}
            <div className="mb-3.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                    Progreso de la jornada
                  </p>
                  <p className="mt-1 text-[14px] font-bold tabular-nums text-white">
                    1 de 3 paradas
                  </p>
                </div>
                <span className="tukit-display text-2xl font-bold tabular-nums text-[#05BA75]">
                  33%
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full w-[33%] rounded-full bg-[#05BA75]" />
              </div>
            </div>

            {/* CTAs */}
            <div className="mb-4 space-y-2">
              <span className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#05BA75] text-[13px] font-semibold text-black">
                <IconTruck />
                Continuar ruta
              </span>
              <span className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/14 bg-transparent text-[12px] font-semibold text-white/80">
                <IconQr />
                Escanear QR / código
              </span>
            </div>

            {/* Paradas */}
            <div className="min-h-0 flex-1">
              <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
                Paradas de hoy
              </p>

              <ul className="space-y-2.5">
                <li className="rounded-2xl border border-[#05BA75]/18 bg-[#05BA75]/[0.04] p-3.5">
                  <div className="flex items-start gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#05BA75] text-[11px] font-bold text-black">
                      1
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-white">
                          Test02
                        </span>
                        <span className="rounded-full bg-[#05BA75]/12 px-2 py-0.5 text-[10px] font-medium text-[#05BA75]">
                          Actual
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[12px] text-white/55">
                        La Rioja 1915
                      </p>
                      <div className="mt-2.5 flex gap-1.5">
                        <span className="rounded-md border border-white/10 bg-black/25 px-2 py-1 text-[10px] font-medium text-white/65">
                          Maps
                        </span>
                        <span className="rounded-md border border-white/10 bg-black/25 px-2 py-1 text-[10px] font-medium text-white/65">
                          Waze
                        </span>
                      </div>
                    </div>
                  </div>
                </li>

                <li className="rounded-2xl border border-white/[0.06] bg-black/30 p-3.5 opacity-70">
                  <div className="flex items-start gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[11px] font-bold text-white/40">
                      2
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-semibold text-white/75">
                          Test03
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/12 px-2 py-0.5 text-[10px] font-semibold text-blue-300/80">
                          <span className="size-1.5 rounded-full bg-blue-500/70" />
                          Asignado
                        </span>
                      </div>
                      <p className="mt-1 truncate text-[12px] text-white/40">
                        Av. Eva Perón 1315
                      </p>
                    </div>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function IconPackage() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M21 8.5 12 3 3 8.5v7L12 21l9-5.5v-7Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M3 8.5 12 14l9-5.5M12 14v7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconRoute() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="6" cy="19" r="2.5" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="18" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M8 17c4-1 4-9 8-10"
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

function IconQr() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M14 14h2v2h-2v-2Zm4 0h2v2h-2v-2Zm-4 4h2v2h-2v-2Zm4 0h2v2h-2v-2Zm-2-2h2v2h-2v-2Z"
        fill="currentColor"
      />
    </svg>
  );
}
