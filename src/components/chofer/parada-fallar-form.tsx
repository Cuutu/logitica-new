"use client";

import { useId, useState } from "react";
import { AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FotoEvidenciaInput } from "@/components/chofer/foto-evidencia-input";
import { MOTIVOS_FALLIDO } from "@/lib/constants";
import { armarNotaFallo } from "@/lib/envio/paradas-chofer";
import { cn } from "@/lib/utils";

type Motivo = (typeof MOTIVOS_FALLIDO)[number];

export type FalloFormValues = {
  /** Texto final guardado como nota del evento. */
  nota: string;
  foto: File | null;
};

export function ParadaFallarForm({
  pending,
  error,
  puedePostergar,
  onSubmit,
  onPostergar,
  onCancel,
  onEdit,
}: {
  pending: boolean;
  error: string | null;
  puedePostergar: boolean;
  onSubmit: (values: FalloFormValues) => void;
  onPostergar: () => void;
  onCancel: () => void;
  onEdit: () => void;
}) {
  const ids = useId();
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [detalle, setDetalle] = useState("");
  const [foto, setFoto] = useState<File | null>(null);

  const requiereDetalle = motivo === "Otro";
  const puedeConfirmar = !!motivo && (!requiereDetalle || detalle.trim().length > 0);

  return (
    <div className="space-y-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
      <div className="space-y-1">
        <p className="text-base font-semibold">¿Qué pasó?</p>
        <p className="text-sm text-muted-foreground">Tocá el motivo y confirmá.</p>
      </div>

      <div className="grid grid-cols-1 gap-2" role="group" aria-label="Motivo">
        {MOTIVOS_FALLIDO.map((m) => {
          const selected = motivo === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={selected}
              disabled={pending}
              onClick={() => {
                setMotivo(m);
                onEdit();
              }}
              className={cn(
                "interactive min-h-13 w-full rounded-xl border px-4 py-3 text-left text-base font-semibold transition-colors",
                selected
                  ? "border-destructive bg-destructive/15 text-destructive"
                  : "border-border bg-background active:bg-muted",
              )}
            >
              {m}
            </button>
          );
        })}
      </div>

      {motivo ? (
        <div className="space-y-2">
          <Label htmlFor={`${ids}-detalle`}>
            {requiereDetalle ? "Describí qué pasó *" : "Detalle (opcional)"}
          </Label>
          <Textarea
            id={`${ids}-detalle`}
            placeholder={
              requiereDetalle
                ? "Describí el motivo"
                : "Detalle extra para la tienda u operación"
            }
            value={detalle}
            onChange={(e) => {
              setDetalle(e.target.value);
              onEdit();
            }}
            rows={2}
            disabled={pending}
          />
        </div>
      ) : null}

      <FotoEvidenciaInput
        file={foto}
        onChange={(f) => {
          setFoto(f);
          onEdit();
        }}
        label="Foto (opcional)"
        hint="Evidencia del intento fallido"
        tone="destructive"
        disabled={pending}
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="space-y-2">
        <Button
          type="button"
          variant="destructive"
          onClick={() =>
            motivo && onSubmit({ nota: armarNotaFallo(motivo, detalle), foto })
          }
          disabled={pending || !puedeConfirmar}
          className="min-h-14 w-full text-base font-semibold"
        >
          {pending
            ? "Guardando..."
            : motivo
              ? `Confirmar: ${motivo}`
              : "Elegí un motivo"}
        </Button>

        {puedePostergar ? (
          <Button
            type="button"
            variant="outline"
            onClick={onPostergar}
            disabled={pending}
            className="min-h-12 w-full"
          >
            <Clock className="mr-2 size-4" />
            Mejor reintentar más tarde
          </Button>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={pending}
          className="min-h-11 w-full"
        >
          Volver
        </Button>
      </div>
    </div>
  );
}
