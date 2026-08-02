type ProductPreviewProps = {
  /** Tarjetas flotantes + acentos de marca (solo hero) */
  floating?: boolean;
};

/** Mockup premium del panel de operaciones — hero. */
export function ProductPreview({ floating = false }: ProductPreviewProps) {
  return (
    <div
      className="relative mx-auto w-full max-w-[540px] lg:mx-0 lg:max-w-none"
      aria-hidden="true"
    >
      <div className="absolute -inset-6 rounded-[2.5rem] bg-[#05BA75]/12 blur-[48px] sm:-inset-8 sm:blur-[56px]" />

      {floating ? (
        <>
          <div className="tukit-float-card pointer-events-none absolute left-0 top-8 z-20 hidden w-[9.25rem] rounded-2xl border border-white/14 bg-[#0c0c0c]/95 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur-md sm:top-9 sm:block lg:left-2">
            <div className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/tukit-mark.png"
                alt=""
                width={20}
                height={20}
                className="size-5 rounded-full object-contain"
              />
              <p className="text-[10px] uppercase tracking-wider text-white/50">
                Hoy
              </p>
            </div>
            <p className="mt-2 text-sm font-semibold tracking-tight text-white">
              12 entregados
            </p>
            <p className="text-[12px] text-[#05BA75]">2 en camino</p>
          </div>

          <div className="tukit-float-card-delay pointer-events-none absolute right-0 bottom-14 z-20 hidden w-[11rem] rounded-2xl border border-white/14 bg-[#0c0c0c]/95 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur-md sm:right-1 sm:bottom-12 sm:block lg:right-2">
            <p className="text-[10px] uppercase tracking-wider text-[#05BA75]/90">
              Próxima parada
            </p>
            <p className="mt-1.5 text-[13px] font-semibold leading-snug tracking-tight text-white">
              Av. Rivadavia 4210
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="tukit-pulse absolute inset-0 rounded-full bg-[#05BA75]/50" />
                <span className="relative size-2 rounded-full bg-[#05BA75]" />
              </span>
              <span className="text-[11px] text-white/55">En camino</span>
            </div>
          </div>
        </>
      ) : null}

      <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#0b0b0b] shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-2 border-b border-white/[0.08] px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="ml-2 inline-flex items-center gap-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/tukit-mark.png"
              alt=""
              width={16}
              height={16}
              className="size-4 rounded-full object-contain"
            />
            <span className="text-[11px] text-white/50">Operación · Hoy</span>
          </span>
          <span className="ml-auto rounded-full bg-[#05BA75]/15 px-2.5 py-0.5 text-[10px] font-medium text-[#05BA75]">
            En vivo
          </span>
        </div>

        <div className="grid gap-3 p-4 sm:grid-cols-5">
          <div className="rounded-xl border border-white/[0.09] bg-white/[0.035] p-3.5 sm:col-span-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-wider text-white/45">
                Envíos del día
              </p>
              <div className="flex gap-1">
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-white/55">
                  Excel
                </span>
                <span className="rounded bg-[#05BA75]/15 px-1.5 py-0.5 text-[9px] text-[#05BA75]">
                  Foto
                </span>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {[
                ["#4821", "Palermo", "En camino", true],
                ["#4820", "Belgrano", "Asignado", false],
                ["#4819", "Caballito", "Entregado", false],
                ["#4818", "Villa Crespo", "No asignado", false],
              ].map(([code, zone, status, active]) => (
                <div
                  key={code as string}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 ${
                    active ? "bg-[#05BA75]/12" : "bg-transparent"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                    <span
                      className={`size-1.5 shrink-0 rounded-[1px] ${
                        active ? "bg-[#05BA75]" : "bg-white/30"
                      }`}
                    />
                    <span className="text-[11px] text-white/55">{code}</span>
                    <span className="truncate text-xs text-white/85">{zone}</span>
                  </div>
                  <span
                    className={`ml-2 shrink-0 text-[11px] font-medium ${
                      status === "Entregado"
                        ? "text-[#05BA75]"
                        : status === "En camino"
                          ? "text-[#05BA75]"
                          : "text-white/50"
                    }`}
                  >
                    {status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:col-span-2">
            <div className="rounded-xl border border-white/[0.09] bg-white/[0.035] p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-white/45">
                Choferes
              </p>
              <ul className="mt-3 space-y-2.5">
                {[
                  ["Juan", "12/14"],
                  ["Ana", "9/11"],
                  ["Leo", "6/10"],
                ].map(([name, progress]) => (
                  <li
                    key={name}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="flex items-center gap-2 text-white/85">
                      <span className="size-1.5 rounded-full bg-[#05BA75]" />
                      {name}
                    </span>
                    <span className="text-xs text-white/50">{progress}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-[#05BA75]/30 bg-[#05BA75]/[0.08] p-3.5">
              <p className="text-[10px] uppercase tracking-wider text-[#05BA75]">
                Próxima parada
              </p>
              <p className="mt-1.5 text-sm font-medium text-white">
                Av. Rivadavia 4210
              </p>
              <p className="mt-0.5 text-[11px] text-white/55">
                Carlos Ruiz · En camino
              </p>
            </div>
          </div>
        </div>

        {floating ? (
          <div className="border-t border-white/[0.08] px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/45">
                  Seguimiento cliente
                </p>
                <p className="mt-0.5 text-[12px] text-white/80">Pedido #4821</p>
              </div>
              <div className="flex items-center gap-1.5">
                {["ok", "ok", "live", "wait"].map((state, i) => (
                  <span
                    key={i}
                    className={`h-1 w-6 rounded-full ${
                      state === "ok"
                        ? "bg-[#05BA75]/75"
                        : state === "live"
                          ? "tukit-route-dash bg-[#05BA75]"
                          : "bg-white/20"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
