"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ZonaOption = { id: string; nombre: string };

const NONE = "__none__";

export function ZonaSelectField({
  zonas,
  value,
  onChange,
  zonaManual,
  className,
}: {
  zonas: ZonaOption[];
  value: string | null;
  onChange: (zonaId: string | null, manual: boolean) => void;
  zonaManual?: boolean;
  className?: string;
}) {
  if (zonas.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        Sin cordones configurados. Configuralos en Liquidaciones → Clientes.
      </p>
    );
  }

  const items = [
    { value: NONE, label: "Sin zona / auto" },
    ...zonas.map((z) => ({ value: z.id, label: z.nombre })),
  ];

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label>Cordón / zona</Label>
        {zonaManual ? (
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            Manual
          </span>
        ) : value ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
            Auto
          </span>
        ) : null}
      </div>
      <Select
        value={value ?? NONE}
        onValueChange={(v) => {
          if (!v || v === NONE) onChange(null, false);
          else onChange(v, true);
        }}
        items={items}
      >
        <SelectTrigger className="h-11 w-full">
          <SelectValue placeholder="Detectar automáticamente" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE} label="Sin zona / auto">
            Sin zona / auto
          </SelectItem>
          {zonas.map((z) => (
            <SelectItem key={z.id} value={z.id} label={z.nombre}>
              {z.nombre}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-[11px] text-muted-foreground">
        Se detecta por dirección. Cambialo si hace falta (precio especial).
      </p>
    </div>
  );
}
