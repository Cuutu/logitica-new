"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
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
import {
  anularReintegrarCobroAction,
  marcarCobradoEnvioAction,
} from "@/app/admin/particulares-actions";
import { formatMoney } from "@/lib/liquidaciones/format";

const MEDIOS = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "MERCADO_PAGO", label: "Mercado Pago" },
  { value: "TARJETA", label: "Tarjeta" },
  { value: "OTRO", label: "Otro" },
] as const;

export function EnvioParticularComercial({
  envio,
}: {
  envio: {
    id: string;
    tipoOrigen: string;
    precioServicio: number | null;
    pagador: string | null;
    medioPagoPrevisto: string | null;
    estadoCobro: string | null;
    remitenteNombre: string | null;
    remitenteTelefono: string | null;
    cobradoImporte: number | null;
    medioPagoReal: string | null;
    entregadoSinCobrarMotivo: string | null;
  };
}) {
  const [pending, startTransition] = useTransition();
  const [showCobro, setShowCobro] = useState(false);
  const [importe, setImporte] = useState(
    envio.precioServicio != null ? String(envio.precioServicio) : "",
  );
  const [medio, setMedio] = useState(envio.medioPagoPrevisto || "EFECTIVO");
  const [obs, setObs] = useState("");
  const [motivo, setMotivo] = useState("");

  if (envio.tipoOrigen !== "PARTICULAR") return null;

  const precio = envio.precioServicio;

  return (
    <section className="surface-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Información comercial</h2>
        <span className="rounded-md bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">
          Particular
        </span>
      </div>

      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">Precio del servicio</dt>
          <dd className="font-medium">
            {precio != null ? formatMoney(precio) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Quién paga</dt>
          <dd className="font-medium">{envio.pagador ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Medio previsto</dt>
          <dd className="font-medium">{envio.medioPagoPrevisto ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Estado del cobro</dt>
          <dd className="font-medium">{envio.estadoCobro ?? "PENDIENTE"}</dd>
        </div>
        {envio.cobradoImporte != null ? (
          <div>
            <dt className="text-muted-foreground">Importe cobrado</dt>
            <dd className="font-medium">
              {formatMoney(envio.cobradoImporte)}
              {envio.medioPagoReal ? ` · ${envio.medioPagoReal}` : ""}
            </dd>
          </div>
        ) : null}
        {envio.remitenteNombre ? (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Remitente</dt>
            <dd className="font-medium">
              {envio.remitenteNombre}
              {envio.remitenteTelefono ? ` · ${envio.remitenteTelefono}` : ""}
            </dd>
          </div>
        ) : null}
        {envio.entregadoSinCobrarMotivo ? (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Entregado sin cobrar</dt>
            <dd className="font-medium text-amber-700 dark:text-amber-300">
              {envio.entregadoSinCobrarMotivo}
            </dd>
          </div>
        ) : null}
      </dl>

      {(envio.estadoCobro ?? "PENDIENTE") === "PENDIENTE" ? (
        <div className="space-y-3">
          {!showCobro ? (
            <Button
              type="button"
              className="min-h-11"
              onClick={() => setShowCobro(true)}
            >
              Marcar como cobrado
            </Button>
          ) : (
            <div className="space-y-3 rounded-lg border p-3">
              <div className="space-y-1">
                <Label>Importe cobrado *</Label>
                <Input
                  type="number"
                  className="h-11"
                  value={importe}
                  onChange={(e) => setImporte(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Medio real *</Label>
                <Select
                  value={medio}
                  onValueChange={(v) => setMedio(v ?? "EFECTIVO")}
                  items={MEDIOS.map((m) => ({
                    value: m.value,
                    label: m.label,
                  }))}
                >
                  <SelectTrigger className="h-11 w-full">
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
              <div className="space-y-1">
                <Label>Observación</Label>
                <Textarea
                  value={obs}
                  onChange={(e) => setObs(e.target.value)}
                  rows={2}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={pending}
                  className="min-h-11"
                  onClick={() => {
                    startTransition(async () => {
                      const res = await marcarCobradoEnvioAction({
                        envioId: envio.id,
                        importe,
                        medioPago: medio,
                        observacion: obs,
                        idempotencyKey: `${envio.id}-admin-${Date.now()}`,
                      });
                      if ("error" in res && res.error) {
                        toast.error(res.error);
                        return;
                      }
                      toast.success("Cobro registrado");
                      setShowCobro(false);
                    });
                  }}
                >
                  Confirmar cobro
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => setShowCobro(false)}
                >
                  Cancelar
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {envio.estadoCobro === "COBRADO" ? (
        <div className="space-y-2">
          <Input
            placeholder="Motivo anulación / reintegro"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            className="h-11"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const res = await anularReintegrarCobroAction({
                    envioId: envio.id,
                    to: "ANULADO",
                    motivo,
                  });
                  if ("error" in res && res.error) {
                    toast.error(res.error);
                    return;
                  }
                  toast.success("Cobro anulado");
                });
              }}
            >
              Anular cobro
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => {
                startTransition(async () => {
                  const res = await anularReintegrarCobroAction({
                    envioId: envio.id,
                    to: "REINTEGRADO",
                    motivo,
                  });
                  if ("error" in res && res.error) {
                    toast.error(res.error);
                    return;
                  }
                  toast.success("Reintegro registrado");
                });
              }}
            >
              Reintegrar
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
