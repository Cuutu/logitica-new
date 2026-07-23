"use client";

import { DEMO_CLIENTES } from "../mock-data";

export function ClientesScreen() {
  return (
    <div className="pb-4">
      <header className="border-b px-4 py-3">
        <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
        <p className="text-xs text-muted-foreground">
          {DEMO_CLIENTES.length} cuentas · demo
        </p>
      </header>
      <ul className="divide-y">
        {DEMO_CLIENTES.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
              {c.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.name}</p>
              <p className="text-[11px] text-muted-foreground">
                {c.enviosHoy} envíos hoy
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold tabular-nums">{c.deuda}</p>
              <p className="text-[10px] text-muted-foreground">deuda</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
