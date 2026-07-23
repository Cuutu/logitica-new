/** Mockup página de seguimiento al cliente. */
export function TrackingPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-[420px]"
      aria-hidden="true"
    >
      <div className="absolute -inset-6 rounded-[2rem] bg-[#05BA75]/10 blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div className="border-b border-white/[0.07] px-5 py-4">
          <p className="text-[10px] uppercase tracking-wider text-white/35">
            Seguimiento
          </p>
          <p className="mt-1 text-sm font-semibold">Pedido #4821</p>
          <p className="text-[12px] text-white/45">TuEnvío · Palermo</p>
        </div>
        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-[#05BA75]/30 bg-[#05BA75]/10 px-4 py-3">
            <p className="text-[11px] font-medium text-[#05BA75]">En camino</p>
            <p className="mt-1 text-sm text-white/80">
              El repartidor está en ruta hacia tu dirección.
            </p>
          </div>
          <ol className="space-y-3">
            {[
              ["Pedido recibido", true],
              ["Asignado a ruta", true],
              ["En camino", true],
              ["Entregado", false],
            ].map(([label, done]) => (
              <li key={label as string} className="flex items-center gap-3">
                <span
                  className={`size-2.5 rounded-full ${
                    done ? "bg-[#05BA75]" : "bg-white/15"
                  }`}
                />
                <span
                  className={`text-sm ${
                    done ? "text-white/80" : "text-white/35"
                  }`}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
