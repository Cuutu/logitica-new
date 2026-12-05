"use client";

import { useId, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FotoEvidenciaInput } from "@/components/chofer/foto-evidencia-input";
import {
  RECEPTOR_TIPOS,
  RECEPTOR_TIPO_LABELS,
  parseReceptorEntrega,
  type ReceptorEntrega,
  type ReceptorTipoValue,
} from "@/lib/envio/receptor";
import { cn } from "@/lib/utils";

export type EntregaFormValues = {
  receptor: ReceptorEntrega;
  foto: File | null;
  cobro?: {
    importe: string;
    medioPago: string;
    tenedorFondos: "CHOFER" | "LOGISTICA";
  };
  entregarSinCobrarMotivo?: string;
};

type ModoCobro = "ninguno" | "cobro" | "sinCobrar";

const MEDIOS = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "MERCADO_PAGO", label: "Mercado Pago" },
  { value: "TARJETA", label: "Tarjeta" },
  { value: "OTRO", label: "Otro" },
];

const TENEDORES = [
  { value: "CHOFER", label: "Yo (chofer) — se descuenta al liquidar" },
  { value: "LOGISTICA", label: "La logística (cuenta / caja)" },
];

export function ParadaEntregarForm({
  destinatario,
  cobroPendiente,
  pending,
  error,
  onSubmit,
  onCancel,
  onEdit,
}: {
  destinatario: string;
  /** Solo en el flujo de escaneo: cobro opcional de un particular con cobro pendiente. */
  cobroPendiente: { precioServicio: number | null; medioPagoPrevisto: string | null } | null;
  pending: boolean;
  /** Error del servidor o de validación: el formulario queda abierto. */
  error: string | null;
  onSubmit: (values: EntregaFormValues) => void;
  onCancel: () => void;
  /** El chofer tocó algo: se limpia el error mostrado. */
  onEdit: () => void;
}) {
  const ids = useId();
  const [receptorTipo, setReceptorTipo] = useState<ReceptorTipoValue>("TITULAR");
  const [receptorNombre, setReceptorNombre] = useState("");
  const [dni, setDni] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const medioInicial = cobroPendiente?.medioPagoPrevisto || "EFECTIVO";
  const [modoCobro, setModoCobro] = useState<ModoCobro>("ninguno");
  const [cobroImporte, setCobroImporte] = useState(
    cobroPendiente?.precioServicio != null ? String(cobroPendiente.precioServicio) : "",
  );
  const [cobroMedio, setCobroMedio] = useState(medioInicial);
  const [tenedorFondos, setTenedorFondos] = useState<"CHOFER" | "LOGISTICA">(
    medioInicial === "EFECTIVO" ? "CHOFER" : "LOGISTICA",
  );
  const [sinCobrarMotivo, setSinCobrarMotivo] = useState("");

  const esTitular = receptorTipo === "TITULAR";
  const mensaje = localError ?? error;

  function edited() {
    setLocalError(null);
    onEdit();
  }

  function submit() {
    const parsed = parseReceptorEntrega({ receptorTipo, receptorNombre, dni });
    if (!parsed.ok) {
      setLocalError(parsed.error);
      return;
    }

    const values: EntregaFormValues = { receptor: parsed.value, foto };
    if (cobroPendiente && modoCobro === "cobro") {
      const importe = Number(cobroImporte.replace(",", "."));
      if (!Number.isFinite(importe) || importe <= 0) {
        setLocalError("Cargá el importe cobrado");
        return;
      }
      values.cobro = { importe: cobroImporte, medioPago: cobroMedio, tenedorFondos };
    }
    if (cobroPendiente && modoCobro === "sinCobrar") {
      if (!sinCobrarMotivo.trim()) {
        setLocalError("Escribí por qué no se cobró");
        return;
      }
      values.entregarSinCobrarMotivo = sinCobrarMotivo.trim();
    }

    setLocalError(null);
    onSubmit(values);
  }

  return (
    <div className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-4">
      <p className="text-base font-semibold">Confirmar entrega</p>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">¿Quién recibió?</legend>
        <div className="grid grid-cols-2 gap-2">
          {RECEPTOR_TIPOS.map((tipo) => {
            const selected = receptorTipo === tipo;
            return (
              <button
                key={tipo}
                type="button"
                aria-pressed={selected}
                disabled={pending}
                onClick={() => {
                  setReceptorTipo(tipo);
                  edited();
                }}
                className={cn(
                  "interactive min-h-11 rounded-xl border px-3 text-sm font-semibold transition-colors",
                  tipo === "PORTERO" && "col-span-2",
                  selected
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-background text-foreground active:bg-muted",
                )}
              >
                {RECEPTOR_TIPO_LABELS[tipo]}
              </button>
            );
          })}
        </div>
        {esTitular ? (
          <p className="text-xs text-muted-foreground">
            Recibe <span className="font-medium text-foreground">{destinatario}</span>.
          </p>
        ) : null}
      </fieldset>

      {!esTitular ? (
        <div className="space-y-2">
          <Label htmlFor={`${ids}-nombre`} className="text-sm font-semibold">
            Nombre de quien recibió <span className="text-destructive">*</span>
          </Label>
          <Input
            id={`${ids}-nombre`}
            autoComplete="off"
            placeholder={
              receptorTipo === "FAMILIAR" ? "Ej: Ana (hermana)" : "Nombre y apellido"
            }
            value={receptorNombre}
            maxLength={80}
            onChange={(e) => {
              setReceptorNombre(e.target.value);
              edited();
            }}
            className="min-h-12 text-base"
            disabled={pending}
          />
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor={`${ids}-dni`} className="text-sm font-semibold">
          {esTitular ? `DNI de ${destinatario}` : "DNI de quien recibió"}{" "}
          <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${ids}-dni`}
          inputMode="numeric"
          autoComplete="off"
          placeholder="Ej: 30123456"
          value={dni}
          onChange={(e) => {
            setDni(e.target.value);
            edited();
          }}
          className="min-h-12 text-base"
          disabled={pending}
        />
        <p className="text-xs text-muted-foreground">Solo números, 7 u 8 dígitos.</p>
      </div>

      {cobroPendiente ? (
        <div className="space-y-3 rounded-xl border border-[#05ba75]/40 bg-[#05ba75]/10 p-3">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#05ba75]">
              Cobro pendiente: $
              {cobroPendiente.precioServicio != null
                ? Math.round(cobroPendiente.precioServicio).toLocaleString("es-AR")
                : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              No hace falta cobrar: la logística lo gestiona. Si igual cobraste, registralo.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ["ninguno", "No cobré"],
                ["cobro", "Cobré"],
                ["sinCobrar", "Sin cobrar (motivo)"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={modoCobro === value}
                disabled={pending}
                onClick={() => {
                  setModoCobro(value);
                  edited();
                }}
                className={cn(
                  "interactive min-h-11 rounded-lg border px-2 text-xs font-semibold",
                  modoCobro === value
                    ? "border-[#05ba75] bg-[#05ba75]/20 text-[#05ba75]"
                    : "border-border bg-background",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {modoCobro === "cobro" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor={`${ids}-importe`} className="text-sm font-semibold">
                  Importe cobrado *
                </Label>
                <Input
                  id={`${ids}-importe`}
                  type="number"
                  inputMode="decimal"
                  className="min-h-12"
                  value={cobroImporte}
                  onChange={(e) => {
                    setCobroImporte(e.target.value);
                    edited();
                  }}
                  disabled={pending}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold">Medio real *</Label>
                <Select
                  value={cobroMedio}
                  onValueChange={(v) => {
                    const next = v ?? "EFECTIVO";
                    setCobroMedio(next);
                    setTenedorFondos(next === "EFECTIVO" ? "CHOFER" : "LOGISTICA");
                  }}
                  items={MEDIOS}
                >
                  <SelectTrigger className="min-h-12 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MEDIOS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-semibold">¿Quién quedó con el dinero? *</Label>
                <Select
                  value={tenedorFondos}
                  onValueChange={(v) =>
                    setTenedorFondos(v === "LOGISTICA" ? "LOGISTICA" : "CHOFER")
                  }
                  items={TENEDORES}
                >
                  <SelectTrigger className="min-h-12 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TENEDORES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}

          {modoCobro === "sinCobrar" ? (
            <div className="space-y-2">
              <Label htmlFor={`${ids}-sin-cobrar`} className="text-sm font-semibold">
                Motivo *
              </Label>
              <Textarea
                id={`${ids}-sin-cobrar`}
                value={sinCobrarMotivo}
                onChange={(e) => {
                  setSinCobrarMotivo(e.target.value);
                  edited();
                }}
                className="min-h-20"
                placeholder="Por qué no se cobró"
                disabled={pending}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      <FotoEvidenciaInput
        file={foto}
        onChange={(f) => {
          setFoto(f);
          edited();
        }}
        label="Foto del paquete"
        hint="Opcional — prueba de entrega"
        disabled={pending}
      />

      {mensaje ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{mensaje}</span>
        </div>
      ) : null}

      <div className="space-y-2 pt-1">
        <Button
          type="button"
          onClick={submit}
          disabled={pending}
          className="min-h-14 w-full text-base font-semibold"
          size="lg"
        >
          {pending ? "Guardando..." : "Listo, quedó entregado"}
        </Button>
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
