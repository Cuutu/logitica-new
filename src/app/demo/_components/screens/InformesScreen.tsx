"use client";

import { DEMO_INFORMES } from "../mock-data";

export function InformesScreen() {
  const metrics = [
    { label: "Creados", value: DEMO_INFORMES.creados },
    { label: "Entregados", value: DEMO_INFORMES.entregados },
    { label: "Fallidos", value: DEMO_INFORMES.fallidos },
    { label: "Tasa éxito", value: DEMO_INFORMES.tasa },
  ];

  return (
    <div className="space-y-5 px-4 pb-4 pt-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Informes</h1>
        <p className="text-xs text-muted-foreground">Últimos 7 días · demo</p>
      </header>

      <div className="grid grid-cols-2 gap-2.5">
        {metrics.map((m) => (
          <div key={m.label} className="surface-card p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {m.label}
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{m.value}</p>
          </div>
        ))}
      </div>

      <section className="surface-card p-4">
        <h2 className="text-sm font-semibold">Top zonas</h2>
        <ul className="mt-3 space-y-2.5">
          {DEMO_INFORMES.topZonas.map((z, i) => (
            <li
              key={z.name}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-muted-foreground">
                {i + 1}. {z.name}
              </span>
              <span className="font-semibold tabular-nums">{z.n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="surface-card p-4">
        <h2 className="text-sm font-semibold">Top choferes</h2>
        <ul className="mt-3 space-y-2.5">
          {DEMO_INFORMES.topChoferes.map((c, i) => (
            <li
              key={c.name}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-muted-foreground">
                {i + 1}. {c.name}
              </span>
              <span className="font-semibold tabular-nums">{c.n}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
