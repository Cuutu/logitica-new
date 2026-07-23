/** Mockup celular chofer — sección producto. */
export function ChoferPreview() {
  const paradas = [
    { orden: 1, nombre: "María Gómez", estado: "entregado" as const },
    { orden: 2, nombre: "Carlos Ruiz", estado: "siguiente" as const },
    { orden: 3, nombre: "Ana Pérez", estado: "pendiente" as const },
    { orden: 4, nombre: "Local Norte", estado: "pendiente" as const },
  ];

  return (
    <div
      className="relative mx-auto w-full max-w-[260px]"
      aria-hidden="true"
    >
      <div className="absolute -inset-6 rounded-[3rem] bg-[#05BA75]/12 blur-3xl" />
      <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-[#0a0a0a] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
        <div className="overflow-hidden rounded-[1.5rem] border border-white/[0.07] bg-[#050505]">
          <div className="absolute left-1/2 top-3 z-10 h-4 w-20 -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center justify-between px-4 pb-1 pt-3">
            <span className="text-[10px] text-white/45">9:41</span>
            <span className="h-1.5 w-4 rounded-sm bg-[#05BA75]/80" />
          </div>
          <div className="flex items-center justify-between px-4 pb-3 pt-1">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-white/35">
                Ruta · Hoy
              </p>
              <p className="text-sm font-semibold">Juan · Norte</p>
            </div>
            <span className="rounded-full bg-[#05BA75]/15 px-2 py-0.5 text-[10px] text-[#05BA75]">
              En calle
            </span>
          </div>
          <div className="px-3 pb-4">
            <div className="rounded-xl border border-[#05BA75]/35 bg-[#05BA75]/10 p-3">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#05BA75]">
                Siguiente
              </p>
              <p className="mt-1 text-sm font-semibold">Carlos Ruiz</p>
              <p className="text-[11px] text-white/50">Bulnes 1180, 3° B</p>
            </div>
            <ul className="mt-2.5 space-y-1.5">
              {paradas.map((p) => (
                <li
                  key={p.orden}
                  className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2.5 py-2"
                >
                  <span
                    className={`grid size-5 place-items-center rounded-full text-[9px] font-semibold ${
                      p.estado === "entregado"
                        ? "bg-[#05BA75]/20 text-[#05BA75]"
                        : p.estado === "siguiente"
                          ? "bg-[#05BA75] text-black"
                          : "bg-white/10 text-white/40"
                    }`}
                  >
                    {p.estado === "entregado" ? "✓" : p.orden}
                  </span>
                  <span className="flex-1 truncate text-[11px] text-white/80">
                    {p.nombre}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
