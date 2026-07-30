"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Wallet } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import {
  DateRangePicker,
  formatYmdLocal,
} from "@/components/ui/date-range-picker";
import { generarLiquidacion } from "@/app/admin/liquidaciones/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { cn } from "@/lib/utils";

type Props = {
  choferId: string;
  choferNombre: string;
  triggerClassName?: string;
  triggerLabel?: string;
  showTriggerIcon?: boolean;
};

function weekRange() {
  const h = new Date();
  const day = h.getDay();
  const diff = day === 0 ? 6 : day - 1;
  const lunes = new Date(h.getFullYear(), h.getMonth(), h.getDate() - diff);
  const domingo = new Date(
    lunes.getFullYear(),
    lunes.getMonth(),
    lunes.getDate() + 6,
  );
  return {
    desde: formatYmdLocal(lunes),
    hasta: formatYmdLocal(domingo),
  };
}

export function ChoferLiquidarSheet({
  choferId,
  choferNombre,
  triggerClassName,
  triggerLabel = "Liquidar",
  showTriggerIcon = false,
}: Props) {
  const router = useRouter();
  const range = weekRange();
  const [open, setOpen] = useState(false);
  const [desde, setDesde] = useState(range.desde);
  const [hasta, setHasta] = useState(range.hasta);
  const [notas, setNotas] = useState("");
  const [pending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      const r = weekRange();
      setDesde(r.desde);
      setHasta(r.hasta);
      setNotas("");
    }
  }

  function handleSubmit() {
    if (!desde || !hasta) {
      toast.error("Elegí el período");
      return;
    }
    startTransition(async () => {
      const result = await generarLiquidacion({
        choferId,
        periodoDesde: desde,
        periodoHasta: hasta,
        notas,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Liquidación generada");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger
          className={cn(
            buttonVariants({ variant: "default", size: "sm" }),
            triggerClassName,
          )}
        >
          {showTriggerIcon ? (
            <Wallet className="size-4 shrink-0 opacity-90" aria-hidden />
          ) : null}
          {triggerLabel}
        </DialogTrigger>

        <FormDialogContent
          icon={<Wallet />}
          title="Liquidar"
          description={`${choferNombre} — pago por entregas y colectas`}
          showCloseButton
        >
          <FormDialogBody className="space-y-4">
            <DateRangePicker
              id={`liq-chofer-${choferId}`}
              label="Período"
              desde={desde}
              hasta={hasta}
              disabled={pending}
              triggerClassName="h-11"
              onChange={({ desde: d, hasta: h }) => {
                setDesde(d);
                setHasta(h);
              }}
            />

            <div className="space-y-2">
              <Label htmlFor={`liq-notas-${choferId}`}>Notas (opcional)</Label>
              <Input
                id={`liq-notas-${choferId}`}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Semana 27, adelanto, etc."
                className="h-11"
                disabled={pending}
              />
            </div>

            <p className="text-xs text-muted-foreground">
              Suma rutas del período × tarifa del chofer. Solo entregas
              ENTREGADO.
            </p>
          </FormDialogBody>

          <FormDialogActions>
            <Button
              type="button"
              className="h-11 w-full"
              disabled={pending || !desde || !hasta}
              onClick={handleSubmit}
            >
              {pending ? "Generando..." : "Generar liquidación"}
            </Button>
          </FormDialogActions>
        </FormDialogContent>
      </Dialog>
    </AdminWriteOnly>
  );
}
