"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  formatVentanaText,
  parseVentanaText,
} from "@/lib/timezone-ar";

type Props = {
  id: string;
  name: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  className?: string;
};

/** Input escrito rápido para ventana de envíos. */
export function VentanaTextField({
  id,
  name,
  label,
  defaultValue = "",
  placeholder = "hoy 19:00 o 14/07 18:00",
  className,
}: Props) {
  const [iso, setIso] = useState(defaultValue);
  const [text, setText] = useState(
    defaultValue ? formatVentanaText(defaultValue) : "",
  );
  const [error, setError] = useState(false);

  function commit(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      setIso("");
      setText("");
      setError(false);
      return;
    }
    const parsed = parseVentanaText(trimmed);
    if (!parsed) {
      setError(true);
      return;
    }
    setIso(parsed);
    setText(formatVentanaText(parsed));
    setError(false);
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input type="hidden" name={name} value={iso} />
      <Input
        id={id}
        value={text}
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          setError(false);
          const parsed = parseVentanaText(next.trim());
          if (parsed) setIso(parsed);
          else if (!next.trim()) setIso("");
        }}
        onBlur={() => commit(text)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(text);
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={placeholder}
        inputMode="text"
        autoComplete="off"
        className={cn(
          "h-11 font-mono text-sm",
          error && "border-destructive focus-visible:ring-destructive/30",
        )}
        aria-invalid={error || undefined}
      />
      {error ? (
        <p className="text-xs text-destructive">
          No entendí. Probá: hoy 19:00 · mañana 18 · 14/07 19:00
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          Escribí y listo. Ej: <span className="font-medium">19:00</span>,{" "}
          <span className="font-medium">mañana 18</span>
        </p>
      )}
    </div>
  );
}
