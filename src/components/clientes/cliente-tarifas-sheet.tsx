"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, DollarSign, MapPinned, Tags } from "lucide-react";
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
  triggerLabel?: string;
  showTriggerIcon?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
};

export function ClienteTarifasSheet({
  clienteId,
  clienteNombre,
  tarifaPorEnvio,
  tarifas,
  zonas,
  mapaUrl,
  triggerClassName,
  triggerLabel = "Tarifas",
  showTriggerIcon = false,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: Props) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = openProp !== undefined;
  const open = isControlled ? openProp : uncontrolledOpen;
  const [mapaOpen, setMapaOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    buildDraft(tarifas, zonas),
  );

  function handleOpenChange(next: boolean) {
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
    if (next) {
      setDraft(buildDraft(tarifas, zonas));
      setMapaOpen(false);
    } else {
      setMapaOpen(false);
    }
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
      handleOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {!hideTrigger ? (
        <DialogTrigger
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            triggerClassName,
          )}
        >
          {showTriggerIcon ? (
            <Tags className="size-4 shrink-0 opacity-80" aria-hidden />
          ) : null}
          {triggerLabel}
        </DialogTrigger>
      ) : null}

      <FormDialogContent
        icon={<DollarSign />}
        title="Tarifas"
        description={`${clienteNombre} — precio por cordón`}
        showCloseButton
      >
        <FormDialogBody className="space-y-4">
          {mapaUrl ? (
            <div className="space-y-2">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/40"
                aria-expanded={mapaOpen}
                onClick={() => setMapaOpen((v) => !v)}
              >
                <span className="inline-flex items-center gap-2 font-medium text-foreground/90">
                  <MapPinned className="size-3.5 shrink-0 text-primary" aria-hidden />
                  Ver cordones
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform",
                    mapaOpen && "rotate-180",
                  )}
                  aria-hidden
                />
              </button>
              {mapaOpen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mapaUrl}
                  alt="Mapa de cordones"
                  className="aspect-[4/3] w-full rounded-xl border bg-muted object-contain"
                />
              ) : null}
            </div>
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
