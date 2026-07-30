"use client";

import { useEffect, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { CalendarIcon, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Parse YYYY-MM-DD → Date local (sin UTC). */
export function parseYmdLocal(ymd: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return undefined;
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

/** Date local → YYYY-MM-DD (sin UTC). */
export function formatYmdLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDay(date: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
    .format(date)
    .replace(/\s*de\s*/gi, " ")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatRangeLabel(desde: string, hasta: string): string {
  const from = parseYmdLocal(desde);
  const to = parseYmdLocal(hasta);
  if (from && to) {
    return `${formatDisplayDay(from)} — ${formatDisplayDay(to)}`;
  }
  if (from) return `${formatDisplayDay(from)} — …`;
  if (to) return `… — ${formatDisplayDay(to)}`;
  return "Elegir fechas";
}

function startOfLocalDay(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addLocalDays(d: Date, days: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

type DateRangeValue = { desde: string; hasta: string };

type DateRangePickerProps = {
  desde?: string;
  hasta?: string;
  onChange: (value: DateRangeValue) => void;
  disabled?: boolean;
  id?: string;
  label?: string;
  className?: string;
  triggerClassName?: string;
};

export function DateRangePicker({
  desde = "",
  hasta = "",
  onChange,
  disabled,
  id = "date-range",
  label = "Período",
  className,
  triggerClassName,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [isNarrow, setIsNarrow] = useState(true);
  const [draft, setDraft] = useState<DateRange | undefined>(() => ({
    from: parseYmdLocal(desde),
    to: parseYmdLocal(hasta),
  }));

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Sync draft when parent value changes while closed.
  useEffect(() => {
    if (open) return;
    setDraft({
      from: parseYmdLocal(desde),
      to: parseYmdLocal(hasta),
    });
  }, [open, desde, hasta]);

  const display = useMemo(
    () => formatRangeLabel(desde, hasta),
    [desde, hasta],
  );

  const draftHint = useMemo(() => {
    if (!draft?.from) return "Tocá el inicio y después el fin";
    if (!draft.to || isSameDay(draft.from, draft.to)) {
      return `Desde ${formatDisplayDay(draft.from)} — elegí el fin`;
    }
    return `${formatDisplayDay(draft.from)} — ${formatDisplayDay(draft.to)}`;
  }, [draft]);

  function commit(next: DateRange | undefined) {
    const from = next?.from;
    const to = next?.to ?? next?.from;
    if (!from || !to) {
      onChange({ desde: "", hasta: "" });
      return;
    }
    onChange({
      desde: formatYmdLocal(from),
      hasta: formatYmdLocal(to),
    });
  }

  function applyPreset(kind: "hoy" | "7d" | "mes" | "limpiar") {
    if (kind === "limpiar") {
      setDraft(undefined);
      onChange({ desde: "", hasta: "" });
      return;
    }

    const today = startOfLocalDay();
    let next: DateRange;

    if (kind === "hoy") {
      next = { from: today, to: today };
    } else if (kind === "7d") {
      next = { from: addLocalDays(today, -6), to: today };
    } else {
      next = {
        from: new Date(today.getFullYear(), today.getMonth(), 1),
        to: today,
      };
    }

    setDraft(next);
    commit(next);
    setOpen(false);
  }

  function handleSelect(_next: DateRange | undefined, triggerDate: Date) {
    const prev = draft;
    const finished =
      Boolean(prev?.from && prev?.to) &&
      !isSameDay(prev!.from!, prev!.to!);

    let next: DateRange;

    // Sin inicio, o rango multi-día ya armado → nuevo inicio (queda abierto)
    if (!prev?.from || finished) {
      next = { from: triggerDate, to: undefined };
      setDraft(next);
      return;
    }

    // Segundo click → completa rango, aplica y cierra
    if (isSameDay(prev.from, triggerDate)) {
      next = { from: prev.from, to: prev.from };
    } else if (triggerDate < prev.from) {
      next = { from: triggerDate, to: prev.from };
    } else {
      next = { from: prev.from, to: triggerDate };
    }

    setDraft(next);
    commit(next);
    setOpen(false);
  }

  function handleApply() {
    if (!draft?.from) return;
    commit({ from: draft.from, to: draft.to ?? draft.from });
    setOpen(false);
  }

  const canApply = Boolean(draft?.from);

  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
      ) : null}

      <Button
        id={id}
        type="button"
        variant="outline"
        disabled={disabled}
        aria-expanded={open}
        className={cn(
          "h-9 w-full min-w-[220px] justify-start gap-2 bg-background px-3 font-normal",
          !desde && !hasta && "text-muted-foreground",
          triggerClassName,
        )}
        onClick={() => setOpen((v) => !v)}
      >
        <CalendarIcon className="size-4 shrink-0 opacity-70" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">{display}</span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 opacity-50 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </Button>

      {open ? (
        <div className="space-y-3 rounded-xl border border-border/70 bg-card p-3 shadow-sm">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["hoy", "Hoy"],
                ["7d", "Últimos 7 días"],
                ["mes", "Este mes"],
                ["limpiar", "Limpiar"],
              ] as const
            ).map(([kind, text]) => (
              <Button
                key={kind}
                type="button"
                variant={kind === "limpiar" ? "ghost" : "secondary"}
                size="sm"
                className="h-8"
                onClick={() => applyPreset(kind)}
              >
                {text}
              </Button>
            ))}
          </div>

          <div className="flex justify-center overflow-x-auto">
            <Calendar
              mode="range"
              locale={es}
              weekStartsOn={1}
              numberOfMonths={isNarrow ? 1 : 2}
              selected={draft}
              onSelect={handleSelect}
              defaultMonth={
                draft?.from ?? parseYmdLocal(desde) ?? startOfLocalDay()
              }
              className="rounded-xl border-0 bg-transparent p-0"
            />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border/50 pt-3">
            <p className="min-w-0 flex-1 text-xs text-muted-foreground">
              {draftHint}
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={() => setOpen(false)}
              >
                Cerrar
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-9 px-4"
                disabled={!canApply}
                onClick={handleApply}
              >
                Listo
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
