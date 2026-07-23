"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import { EstadoBadge } from "@/components/envios/estado-badge";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { buttonVariants } from "@/components/ui/button";
import { reprogramarEnvioFallidoAChofer } from "@/app/admin/envios/actions";
import { cn } from "@/lib/utils";
import type { EstadoEnvio } from "@/generated/prisma/client";

export type ReprogramableEnvio = {
  id: string;
  codigo: string;
  destinatario: string;
  direccion: string;
  telefono: string | null;
  notasEntrega: string | null;
  updatedAt: Date | string;
  clienteNombre: string;
  choferNombre: string | null;
};

type ChoferOption = {
  id: string;
  nombre: string;
};

function formatWhen(d: Date | string) {
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(d));
}

export function InicioReprogramables({
  envios,
  choferes,
}: {
  envios: ReprogramableEnvio[];
  choferes: ChoferOption[];
}) {
  if (envios.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <AlertTriangle className="size-3.5" />
        Entregas reprogramables ({envios.length})
      </h2>
      <ul className="space-y-3">
        {envios.map((e) => (
          <li key={e.id} className="surface-card overflow-hidden p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/admin/envios/${e.id}`}
                    className="font-mono text-xs font-medium text-primary hover:underline"
                  >
                    {e.codigo.slice(0, 8)}
                  </Link>
                  <EstadoBadge estado={"FALLIDO" as EstadoEnvio} />
                  <span className="text-xs text-muted-foreground">
                    {formatWhen(e.updatedAt)}
                  </span>
                </div>
                <p className="truncate font-medium">{e.destinatario}</p>
                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {e.clienteNombre}
                  {e.choferNombre ? ` · Fue: ${e.choferNombre}` : ""}
                  {" · "}
                  {e.direccion}
                </p>
                {e.notasEntrega ? (
                  <p className="line-clamp-2 text-xs text-amber-700 dark:text-amber-400">
                    Motivo: {e.notasEntrega}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-3">
              <ReprogramarSheet envio={e} choferes={choferes} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ReprogramarSheet({
  envio,
  choferes,
}: {
  envio: ReprogramableEnvio;
  choferes: ChoferOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [choferId, setChoferId] = useState(choferes[0]?.id ?? "");
  const [pending, startTransition] = useTransition();

  const selectItems = choferes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));

  function confirm() {
    if (!choferId) {
      toast.error("Elegí un chofer");
      return;
    }
    startTransition(async () => {
      const result = await reprogramarEnvioFallidoAChofer({
        envioId: envio.id,
        choferId,
      });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      const nombre =
        choferes.find((c) => c.id === choferId)?.nombre ?? "chofer";
      toast.success(`Reprogramado → ${nombre}`);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <AdminWriteOnly>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          disabled={choferes.length === 0}
          className={cn(
            buttonVariants({ variant: "default" }),
            "h-11 w-full font-semibold uppercase tracking-wide",
          )}
        >
          <RotateCcw className="size-4" />
          Reprogramar
        </DialogTrigger>

        <FormDialogContent
          icon={<RotateCcw />}
          title="Reprogramar entrega"
          description={`${envio.destinatario} — elegí chofer para el nuevo intento.`}
        >
          <FormDialogBody>
            {choferes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay choferes activos.
              </p>
            ) : (
              <div className="space-y-2">
                <Label>Chofer</Label>
                <Select
                  value={choferId}
                  onValueChange={(v) => v && setChoferId(v)}
                  items={selectItems}
                >
                  <SelectTrigger className="h-11 w-full">
                    <SelectValue placeholder="Elegir chofer" />
                  </SelectTrigger>
                  <SelectContent>
                    {choferes.map((c) => (
                      <SelectItem key={c.id} value={c.id} label={c.nombre}>
                        {c.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Se agrega a la ruta de hoy del chofer (o crea una nueva).
                </p>
              </div>
            )}
          </FormDialogBody>
          <FormDialogActions>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={pending || !choferId}
              onClick={confirm}
              className="min-w-[140px]"
            >
              {pending ? "Reprogramando..." : "Confirmar"}
            </Button>
          </FormDialogActions>
        </FormDialogContent>
      </Dialog>
    </AdminWriteOnly>
  );
}
