"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import {
  deleteLogisticaPermanenteAction,
  getLogisticaDeletePreflightAction,
  toggleLogisticaActiva,
} from "@/app/superadmin/actions";
import { canConfirmHardDelete } from "@/lib/superadmin/delete-logistica-policy";
import type { LogisticaDependencyCounts } from "@/lib/superadmin/delete-logistica-policy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { SA_FIELD_CLASS } from "@/components/superadmin/sa-ui";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Preflight = {
  logistica: { id: string; nombre: string; slug: string; activa: boolean };
  counts: LogisticaDependencyCounts;
  decision: {
    allowed: boolean;
    mode: string;
    reason?: string;
    message?: string;
  };
};

export function DeleteLogisticaDialog({
  logisticaId,
  logisticaNombre,
  open,
  onOpenChange,
  redirectOnSuccess,
}: {
  logisticaId: string;
  logisticaNombre: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  redirectOnSuccess?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [preflight, setPreflight] = useState<Preflight | null>(null);
  const [preflightError, setPreflightError] = useState<string | null>(null);
  const [typedName, setTypedName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const loadingPreflight = open && !preflight && !preflightError;

  function handleOpenChange(next: boolean) {
    if (pending) return;
    if (!next) {
      setPreflight(null);
      setPreflightError(null);
      setTypedName("");
      setAccepted(false);
    }
    onOpenChange(next);
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      const res = await getLogisticaDeletePreflightAction(logisticaId);
      if (cancelled) return;
      if ("error" in res && res.error) {
        setPreflightError(res.error);
        setPreflight(null);
        return;
      }
      if (!("logistica" in res) || !res.counts) {
        setPreflightError("No se pudo cargar el preflight");
        return;
      }
      setPreflight({
        logistica: res.logistica,
        counts: res.counts,
        decision: res.decision,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [open, logisticaId]);

  const nombre = preflight?.logistica.nombre ?? logisticaNombre;
  const canSubmit =
    !!preflight?.decision.allowed &&
    canConfirmHardDelete({
      logisticaNombre: nombre,
      typedName,
      acceptedIrreversible: accepted,
    }) &&
    !pending;

  function onDelete() {
    if (!canSubmit || pending) return;
    startTransition(async () => {
      const res = await deleteLogisticaPermanenteAction({
        logisticaId,
        typedName,
        acceptedIrreversible: accepted,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Logística eliminada correctamente");
      handleOpenChange(false);
      if (redirectOnSuccess) {
        router.push(redirectOnSuccess);
      }
      router.refresh();
    });
  }

  function onDeactivate() {
    startTransition(async () => {
      await toggleLogisticaActiva(logisticaId, false);
      toast.success("Logística desactivada");
      handleOpenChange(false);
      router.refresh();
    });
  }

  const counts = preflight?.counts;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "max-h-[min(92dvh,40rem)] w-full max-w-lg overflow-y-auto border-white/10 bg-[var(--tukit-surface-2)] sm:max-w-lg",
          "max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-2xl",
        )}
        showCloseButton={!pending}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Trash2 className="size-4 text-destructive" />
            Eliminar logística permanentemente
          </DialogTitle>
          <DialogDescription className="text-white/55">
            Esta acción eliminará la logística “{nombre}” y sus datos
            operativos asociados. No se puede deshacer.
          </DialogDescription>
        </DialogHeader>

        {loadingPreflight ? (
          <div className="space-y-2 py-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-8 animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        ) : preflightError ? (
          <div className="space-y-3 py-2">
            <p className="text-sm text-destructive">{preflightError}</p>
            <Button
              type="button"
              variant="outline"
              className="sa-touch w-full"
              onClick={() => handleOpenChange(false)}
            >
              Cerrar
            </Button>
          </div>
        ) : preflight && !preflight.decision.allowed ? (
          <div className="space-y-4 py-2">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
              {preflight.decision.message}
            </p>
            {counts ? <CountsList counts={counts} /> : null}
            <DialogFooter className="border-white/10 bg-transparent sm:justify-stretch">
              <Button
                type="button"
                variant="outline"
                className="sa-touch w-full sm:flex-1"
                disabled={pending}
                onClick={() => handleOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                className="sa-touch w-full sm:flex-1"
                disabled={pending}
                onClick={onDeactivate}
              >
                Desactivar logística
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4">
            {counts ? <CountsList counts={counts} /> : null}

            <div className="space-y-2">
              <Label htmlFor="confirm-nombre" className="text-white/70">
                Escribí “{nombre}” para confirmar
              </Label>
              <Input
                id="confirm-nombre"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                autoComplete="off"
                disabled={pending}
                className={cn(SA_FIELD_CLASS, "w-full caret-white")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
              />
            </div>

            <label className="flex items-start gap-3 text-sm text-white/70">
              <Checkbox
                checked={accepted}
                onCheckedChange={(v) => setAccepted(v === true)}
                disabled={pending}
                className="mt-0.5 size-5"
                aria-label="Entiendo que esta acción no se puede deshacer"
              />
              <span>Entiendo que esta acción no se puede deshacer</span>
            </label>

            <DialogFooter className="border-white/10 bg-transparent">
              <Button
                type="button"
                variant="outline"
                className="sa-touch w-full sm:w-auto"
                disabled={pending}
                onClick={() => handleOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="sa-touch w-full bg-destructive text-white hover:bg-destructive/90 disabled:opacity-40 sm:w-auto"
                disabled={!canSubmit}
                onClick={onDelete}
              >
                {pending ? "Eliminando…" : "Eliminar permanentemente"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CountsList({ counts }: { counts: LogisticaDependencyCounts }) {
  const items = [
    `${counts.clientes} clientes`,
    `${counts.choferes} choferes`,
    `${counts.envios} pedidos`,
    `${counts.rutas} rutas`,
    `${counts.evidencias} archivos o evidencias`,
    `${counts.users} usuarios`,
    `${counts.eventos} eventos`,
    `${counts.paradas} paradas`,
    `${counts.integraciones} integraciones`,
    `${counts.liquidacionesChofer} liquidaciones de choferes`,
    `${counts.liquidacionesCliente} liquidaciones de clientes`,
    `${counts.liquidacionesPlatform} liquidaciones de plataforma`,
    `${counts.zonas} zonas`,
    `${counts.asignacionReglas} reglas de asignación`,
    `${counts.invitaciones} invitaciones`,
  ];
  return (
    <ul className="grid grid-cols-1 gap-1 rounded-xl border border-white/10 bg-black/20 p-3 text-xs text-white/60 sm:grid-cols-2">
      {items.map((t) => (
        <li key={t}>· {t}</li>
      ))}
    </ul>
  );
}
