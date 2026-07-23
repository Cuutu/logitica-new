"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cerrarLiquidacionCliente,
  marcarLiquidacionClientePagada,
  registrarPagoLiquidacionCliente,
} from "@/app/admin/liquidaciones/actions";
import { formatMoney } from "@/lib/liquidaciones/format";
import type { EstadoLiquidacion } from "@/generated/prisma/client";

export function LiquidacionClienteActions({
  id,
  estado,
  saldoPendiente = 0,
}: {
  id: string;
  estado: EstadoLiquidacion;
  saldoPendiente?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [monto, setMonto] = useState("");
  const [showPago, setShowPago] = useState(false);

  function run(action: () => Promise<{ error?: string; success?: boolean }>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) toast.error(result.error);
      else {
        toast.success("Actualizado");
        setMonto("");
        setShowPago(false);
        router.refresh();
      }
    });
  }

  if (estado === "BORRADOR") {
    return (
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => cerrarLiquidacionCliente(id))}
      >
        Cerrar
      </Button>
    );
  }

  if (saldoPendiente <= 0 || estado === "PAGADA") {
    return <span className="text-xs text-muted-foreground">Pagada</span>;
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap justify-end gap-1">
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => marcarLiquidacionClientePagada(id))}
        >
          Pago total
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() => setShowPago((v) => !v)}
        >
          Pago parcial
        </Button>
      </div>
      {showPago ? (
        <div className="flex items-center gap-1">
          <Input
            type="number"
            min={0}
            step="0.01"
            max={saldoPendiente}
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder={formatMoney(saldoPendiente)}
            className="h-8 w-24 text-xs"
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={pending || !monto || Number(monto) <= 0}
            onClick={() =>
              run(() =>
                registrarPagoLiquidacionCliente({
                  liquidacionId: id,
                  monto: Number(monto),
                }),
              )
            }
          >
            OK
          </Button>
        </div>
      ) : null}
    </div>
  );
}
