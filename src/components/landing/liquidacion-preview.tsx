/** Mock resumen liquidación chofer / período. */
export function LiquidacionPreview() {
  const rows = [
    { label: "Entregas", value: "148" },
    { label: "Tarifa base", value: "$ 186.000" },
    { label: "Extras", value: "$ 12.400" },
    { label: "Ajustes", value: "-$ 3.200" },
  ] as const;

  return (
    <div
      className="relative mx-auto w-full max-w-[380px]"
      aria-hidden="true"
    >
      <div className="absolute -inset-6 rounded-[2rem] bg-[#05BA75]/10 blur-3xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <div className="border-b border-white/[0.07] px-5 py-4">
          <p className="text-[10px] uppercase tracking-wider text-white/35">
            Liquidación
          </p>
          <p className="mt-1 text-sm font-semibold text-white">
            Juan Pérez · Semana 12
          </p>
          <p className="text-[12px] text-white/45">17–23 mar · Cerrada</p>
        </div>

        <div className="space-y-2.5 p-5">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2"
            >
              <span className="text-[12px] text-white/45">{row.label}</span>
              <span className="text-sm font-medium text-white/85">
                {row.value}
              </span>
            </div>
          ))}

          <div className="mt-2 flex items-center justify-between rounded-xl border border-[#05BA75]/30 bg-[#05BA75]/10 px-3.5 py-3">
            <span className="text-[12px] font-medium text-[#05BA75]">
              Total a pagar
            </span>
            <span className="tukit-display text-lg font-bold tracking-tight text-white">
              $ 195.200
            </span>
          </div>
          <p className="pt-1 text-center text-[10px] text-white/35">
            Portal cliente · PDF facturación
          </p>
        </div>
      </div>
    </div>
  );
}
