"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateLogisticaPrecio } from "@/app/superadmin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import { cn } from "@/lib/utils";

export function LogisticaPricingForm({
  logisticaId,
  precioPorEntrega,
}: {
  logisticaId: string;
  precioPorEntrega: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <section id="pricing" className="sa-surface space-y-4 p-4 md:p-5">
      <div>
        <h2 className="text-sm font-semibold text-white">Pricing</h2>
        <p className="mt-1 text-sm text-white/50">
          Precio que TUKIT cobra a esta logística por cada pedido entregado.
          Las liquidaciones nuevas usan este valor (snapshot). Las ya emitidas
          no cambian.
        </p>
      </div>
      <form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const raw = Number(fd.get("precioPorEntrega"));
          startTransition(async () => {
            const res = await updateLogisticaPrecio(logisticaId, raw);
            if ("error" in res && res.error) {
              toast.error(res.error);
              return;
            }
            toast.success("Precio actualizado");
            router.refresh();
          });
        }}
      >
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="precioPorEntrega" className="text-white/70">
            Precio por paquete (ARS)
          </Label>
          <Input
            id="precioPorEntrega"
            name="precioPorEntrega"
            type="number"
            min={0}
            step="1"
            required
            defaultValue={precioPorEntrega}
            disabled={pending}
            className={cn(SA_FIELD_CLASS, "w-full")}
          />
        </div>
        <Button type="submit" className="sa-touch w-full sm:w-auto" disabled={pending}>
          {pending ? "Guardando…" : "Guardar precio"}
        </Button>
      </form>
    </section>
  );
}
