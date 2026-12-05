"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Foto opcional de evidencia (cámara o galería) con vista previa. */
export function FotoEvidenciaInput({
  file,
  onChange,
  label,
  hint,
  tone = "primary",
  disabled,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  label: string;
  hint: string;
  tone?: "primary" | "destructive";
  disabled?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function clear() {
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={inputId} className="text-sm font-semibold">
        {label}
      </Label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      {file && preview ? (
        <div className="overflow-hidden rounded-xl border bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt={label} className="aspect-[4/3] w-full object-cover" />
          <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
            <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
              <Camera className="size-3.5 shrink-0" />
              {file.name}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={clear}
              disabled={disabled}
            >
              Quitar
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className="interactive flex min-h-20 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-background px-4 py-4 text-center active:bg-muted/50"
        >
          <span
            className={cn(
              "flex size-10 items-center justify-center rounded-full",
              tone === "destructive"
                ? "bg-destructive/10 text-destructive"
                : "bg-primary/10 text-primary",
            )}
          >
            <Camera className="size-5" />
          </span>
          <span className="text-sm font-semibold">Sacar o elegir foto</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </button>
      )}
    </div>
  );
}
