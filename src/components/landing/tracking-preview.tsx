/** Mock seguimiento destinatario — estado del pedido sin cola del chofer. */
export function TrackingPreview() {
  return (
    <div
      className="relative mx-auto w-full max-w-[380px] lg:mx-0 lg:max-w-[400px]"
      aria-hidden="true"
    >
      <div className="absolute -inset-5 rounded-[2rem] bg-[#05BA75]/[0.07] blur-[40px]" />

      <div className="relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">
              Seguimiento
            </p>
            <p className="mt-0.5 text-[14px] font-semibold text-white">
              Pedido #4821
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#05BA75]/35 bg-[#05BA75]/12 px-2.5 py-1 text-[10px] font-semibold text-[#05BA75]">
            En camino
          </span>
        </div>

        <div className="flex flex-col gap-3.5 p-4 sm:p-5">
          <div className="rounded-xl border border-[#05BA75]/25 bg-[#05BA75]/[0.08] px-3.5 py-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#05BA75]/85">
              En cola
            </p>
            <p className="tukit-display mt-1 text-[16px] font-semibold tracking-tight text-white sm:text-[17px]">
              Faltan <span className="tabular-nums text-[#05BA75]">3</span>{" "}
              pedidos para que llegue el tuyo
            </p>
            <p className="mt-1 text-[13px] leading-snug text-white/50">
              Te avisamos por WhatsApp y email en cada avance.
            </p>
          </div>

          <ol className="space-y-2.5">
            {[
              { label: "Pedido recibido", done: true, current: false },
              { label: "Asignado a ruta", done: true, current: false },
              { label: "En camino", done: false, current: true },
              { label: "Entregado", done: false, current: false },
            ].map((step) => (
              <li key={step.label} className="flex items-center gap-2.5">
                <span
                  className={`size-2.5 shrink-0 rounded-full ${
                    step.done
                      ? "bg-[#05BA75]"
                      : step.current
                        ? "bg-[#05BA75] ring-2 ring-[#05BA75]/30"
                        : "bg-white/15"
                  }`}
                />
                <span
                  className={`flex-1 text-[13px] ${
                    step.done || step.current
                      ? "text-white/80"
                      : "text-white/30"
                  }`}
                >
                  {step.label}
                </span>
                <span className="text-[12px] text-white/35">
                  {step.done ? "✓" : step.current ? "●" : ""}
                </span>
              </li>
            ))}
          </ol>

          <p className="border-t border-white/[0.06] pt-3 text-[11px] text-white/40">
            WhatsApp enviado · Email enviado
          </p>
        </div>
      </div>
    </div>
  );
}
