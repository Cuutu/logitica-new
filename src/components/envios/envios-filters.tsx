"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState, useTransition } from "react";
import { MapPinOff, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ESTADO_ENVIO_LABELS } from "@/lib/constants";
import type { EstadoEnvio } from "@/generated/prisma/client";
import {
  ENVIOS_BASE_PATH,
  ESTADO_POR_ASIGNAR,
  hasFechaFilter,
  parseEnviosFilters,
  type RawSearchParams,
} from "@/app/admin/envios/filtros";
import { cn } from "@/lib/utils";

type Option = { id: string; nombre: string };

type FechaModo = "todas" | "hoy" | "7d" | "rango";

const FECHA_ITEMS: { value: FechaModo; label: string }[] = [
  { value: "todas", label: "Todas las fechas" },
  { value: "hoy", label: "Hoy" },
  { value: "7d", label: "Últimos 7 días" },
  { value: "rango", label: "Rango…" },
];

const FECHA_POR_ITEMS = [
  { value: "carga", label: "Fecha de carga" },
  { value: "actividad", label: "Último cambio" },
];

function FilterSelect({
  id,
  label,
  value,
  items,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: string;
  items: { value: string; label: string }[];
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <Select
        value={value}
        onValueChange={(v) => onChange(v ?? "")}
        items={items}
      >
        <SelectTrigger id={id} className="w-full bg-background">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function EnviosFilters({
  clientes,
  choferes = [],
  zonas = [],
}: {
  clientes: Option[];
  choferes?: Option[];
  zonas?: Option[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const filters = useMemo(() => {
    const raw: RawSearchParams = {};
    for (const [k, v] of searchParams.entries()) raw[k] = v;
    return parseEnviosFilters(raw);
  }, [searchParams]);

  const fechaActual: FechaModo = filters.fecha
    ? filters.fecha
    : filters.desde || filters.hasta
      ? "rango"
      : "todas";
  /** "Rango…" elegido pero todavía sin fechas: mostramos el calendario. */
  const [rangoAbierto, setRangoAbierto] = useState(false);
  const fechaModo: FechaModo =
    rangoAbierto && fechaActual === "todas" ? "rango" : fechaActual;

  const activos = [
    filters.estado,
    filters.clienteId,
    filters.choferId,
    filters.zonaId,
    filters.sinUbicacion,
    hasFechaFilter(filters),
  ].filter(Boolean).length;
  const [panelAbierto, setPanelAbierto] = useState(activos > 0);

  const apply = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      params.delete("page");
      const qs = params.toString();
      startTransition(() => {
        router.push(qs ? `${ENVIOS_BASE_PATH}?${qs}` : ENVIOS_BASE_PATH);
      });
    },
    [router, searchParams],
  );

  function onFechaModo(v: string) {
    const modo = v as FechaModo;
    if (modo === "rango") {
      setRangoAbierto(true);
      return;
    }
    setRangoAbierto(false);
    if (modo === "todas") {
      apply({ fecha: "", desde: "", hasta: "", fechaPor: "" });
    } else {
      apply({ fecha: modo, desde: "", hasta: "" });
    }
  }

  function clearFilters() {
    setRangoAbierto(false);
    startTransition(() => router.push(ENVIOS_BASE_PATH));
  }

  const hasFilters = activos > 0 || !!filters.q;

  const estadoItems = [
    { value: "all", label: "Todos" },
    { value: ESTADO_POR_ASIGNAR, label: "Por asignar (no asignado + reprogramado)" },
    ...(Object.keys(ESTADO_ENVIO_LABELS) as EstadoEnvio[]).map((e) => ({
      value: e,
      label: ESTADO_ENVIO_LABELS[e],
    })),
  ];
  const clienteItems = [
    { value: "all", label: "Todos" },
    ...clientes.map((c) => ({ value: c.id, label: c.nombre })),
  ];
  const choferItems = [
    { value: "all", label: "Todos" },
    ...choferes.map((c) => ({ value: c.id, label: c.nombre })),
  ];
  const zonaItems = [
    { value: "all", label: "Todas" },
    ...zonas.map((z) => ({ value: z.id, label: z.nombre })),
  ];

  const allToEmpty = (v: string) => (!v || v === "all" ? "" : v);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          key={filters.q}
          id="filtro-q"
          aria-label="Buscar envíos"
          placeholder="Código, nº de pedido, nombre, teléfono, dirección..."
          className="h-11 w-full bg-background"
          defaultValue={filters.q}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              apply({ q: (e.target as HTMLInputElement).value.trim() });
            }
          }}
          onBlur={(e) => {
            if (e.target.value.trim() !== filters.q) {
              apply({ q: e.target.value.trim() });
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="h-11 shrink-0 md:hidden"
          aria-expanded={panelAbierto}
          onClick={() => setPanelAbierto((v) => !v)}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          Filtros{activos ? ` (${activos})` : ""}
        </Button>
      </div>

      <div
        className={cn(
          "grid grid-cols-2 items-end gap-3 md:grid md:grid-cols-3 lg:grid-cols-6",
          !panelAbierto && "hidden md:grid",
          pending && "opacity-70",
        )}
      >
        <FilterSelect
          id="filtro-fecha"
          label="Fecha"
          value={fechaModo}
          items={FECHA_ITEMS}
          onChange={onFechaModo}
        />
        <FilterSelect
          id="filtro-estado"
          label="Estado"
          value={filters.estado ?? "all"}
          items={estadoItems}
          onChange={(v) => apply({ estado: allToEmpty(v) })}
        />
        <FilterSelect
          id="filtro-cliente"
          label="Cliente"
          value={filters.clienteId ?? "all"}
          items={clienteItems}
          onChange={(v) => apply({ clienteId: allToEmpty(v) })}
        />
        <FilterSelect
          id="filtro-chofer"
          label="Chofer"
          value={filters.choferId ?? "all"}
          items={choferItems}
          onChange={(v) => apply({ choferId: allToEmpty(v) })}
        />
        {zonas.length > 0 ? (
          <FilterSelect
            id="filtro-zona"
            label="Zona"
            value={filters.zonaId ?? "all"}
            items={zonaItems}
            onChange={(v) => apply({ zonaId: allToEmpty(v) })}
          />
        ) : null}
        <div className="flex items-end gap-2">
          <Button
            type="button"
            variant={filters.sinUbicacion ? "default" : "outline"}
            className="h-9 flex-1"
            aria-pressed={filters.sinUbicacion}
            onClick={() =>
              apply({ ubicacion: filters.sinUbicacion ? "" : "sin" })
            }
            title="Envíos sin coordenadas (no se pudieron ubicar en el mapa)"
          >
            <MapPinOff className="size-4" aria-hidden />
            Sin ubicación
          </Button>
          {hasFilters ? (
            <Button
              variant="ghost"
              className="h-9 shrink-0"
              onClick={clearFilters}
              disabled={pending}
            >
              Limpiar
            </Button>
          ) : null}
        </div>

        {fechaModo === "rango" ? (
          <DateRangePicker
            id="filtro-rango"
            label="Rango de fechas"
            className="col-span-2 md:col-span-2"
            desde={filters.desde ?? ""}
            hasta={filters.hasta ?? ""}
            disabled={pending}
            onChange={({ desde, hasta }) => {
              if (!desde && !hasta) setRangoAbierto(false);
              apply({ fecha: "", desde, hasta });
            }}
          />
        ) : null}
        {fechaModo !== "todas" ? (
          <FilterSelect
            id="filtro-fecha-por"
            label="Según"
            value={filters.fechaPor}
            items={FECHA_POR_ITEMS}
            onChange={(v) =>
              apply({ fechaPor: v === "actividad" ? "actividad" : "" })
            }
          />
        ) : null}
      </div>
    </div>
  );
}
