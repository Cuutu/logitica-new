"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DollarSign } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import { saveClienteZonaTarifas } from "@/app/admin/liquidaciones/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { cn } from "@/lib/utils";

type Zona = { id: string; nombre: string };
type Props = {
  clienteId: string;
  clienteNombre: string;
  tarifaPorEnvio: number | null;
  tarifas: { zonaId: string; monto: number }[];
  zonas: Zona[];
  mapaUrl: string | null;
  triggerClassName?: string;
};

export function ClienteTarifasSheet({
  clienteId,
  clienteNombre,
  tarifaPorEnvio,
  tarifas,
  zonas,
  mapaUrl,
  triggerClassName,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    buildDraft(tarifas, zonas),
  );

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setDraft(buildDraft(tarifas, zonas));
  }

  function save() {
    startTransition(async () => {
      const payload = zonas.map((z) => {
        const raw = draft[z.id]?.trim();
        if (!raw) return { zonaId: z.id, monto: null };
        const n = Number(raw.replace(",", "."));
        return {
          zonaId: z.id,
          monto: Number.isFinite(n) ? n : null,
        };
      });
      const result = await saveClienteZonaTarifas({
        clienteId,
        tarifas: payload,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Tarifas guardadas");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          triggerClassName,
        )}
      >
        Tarifas
      </DialogTrigger>

      <FormDialogContent
        icon={<DollarSign />}
        title="Tarifas"
        description={`${clienteNombre} — precio por cordón`}
        showCloseButton
      >
        <FormDialogBody className="space-y-4">
          {mapaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mapaUrl}
              alt="Mapa de cordones"
              className="aspect-[4/3] w-full rounded-xl border bg-muted object-contain"
            />
          ) : null}

          {zonas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Primero configurá cordones arriba (foto o Seed AMBA).
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Vacío = tarifa base
                {tarifaPorEnvio != null
                  ? ` ($${tarifaPorEnvio})`
                  : " ($500)"}
                .
              </p>
              <div className="space-y-3">
                {zonas.map((z) => (
                  <div key={z.id} className="space-y-1.5">
                    <Label className="text-sm">{z.nombre}</Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="100"
                      placeholder="—"
                      value={draft[z.id] ?? ""}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [z.id]: e.target.value }))
                      }
                      className="h-11"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </FormDialogBody>

        <FormDialogActions>
          <AdminWriteOnly>
            <Button
              type="button"
              className="h-11 w-full"
              disabled={pending || zonas.length === 0}
              onClick={save}
            >
              {pending ? "Guardando..." : "Guardar tarifas"}
            </Button>
          </AdminWriteOnly>
        </FormDialogActions>
      </FormDialogContent>
    </Dialog>
  );
}

function buildDraft(
  tarifas: { zonaId: string; monto: number }[],
  zonas: Zona[],
): Record<string, string> {
  const map = new Map(tarifas.map((t) => [t.zonaId, t.monto]));
  const out: Record<string, string> = {};
  for (const z of zonas) {
    const m = map.get(z.id);
    out[z.id] = m != null ? String(m) : "";
  }
  return out;
}
