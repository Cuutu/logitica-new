"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Route } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { updateRuta } from "@/app/admin/actions";
import { OptimizarOrdenButton } from "@/components/rutas/optimizar-orden-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EstadoEnvio, Rol } from "@/generated/prisma/client";
import { formatChoferOptionLabel } from "@/lib/chofer-label";

type EnvioItem = {
  id: string;
  destinatario: string;
  direccion: string;
  estado: EstadoEnvio;
  cliente: { nombre: string };
};

type Chofer = {
  id: string;
  user: { nombre: string; rol?: string };
};

const ESTADOS_BLOQUEADOS: EstadoEnvio[] = [
  "EN_CAMINO",
  "ENTREGADO",
  "FALLIDO",
];

type EditarRutaDialogProps = {
  rutaId: string;
  choferId: string;
  fecha: string;
  enviosActuales: EnvioItem[];
  enviosPendientes: EnvioItem[];
  choferes: Chofer[];
};

export function EditarRutaDialog({
  rutaId,
  choferId: initialChoferId,
  fecha: initialFecha,
  enviosActuales,
  enviosPendientes,
  choferes,
}: EditarRutaDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [choferId, setChoferId] = useState(initialChoferId);
  const [fecha, setFecha] = useState(initialFecha);
  const [selected, setSelected] = useState<string[]>(() =>
    enviosActuales.map((e) => e.id),
  );

  const catalog = useMemo(() => {
    const map = new Map<string, EnvioItem>();
    for (const e of enviosActuales) map.set(e.id, e);
    for (const e of enviosPendientes) map.set(e.id, e);
    return map;
  }, [enviosActuales, enviosPendientes]);

  const lockedIds = useMemo(
    () =>
      new Set(
        enviosActuales
          .filter((e) => ESTADOS_BLOQUEADOS.includes(e.estado))
          .map((e) => e.id),
      ),
    [enviosActuales],
  );

  function resetForm() {
    setChoferId(initialChoferId);
    setFecha(initialFecha);
    setSelected(enviosActuales.map((e) => e.id));
  }

  function toggle(id: string) {
    if (lockedIds.has(id)) return;
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function move(id: string, dir: -1 | 1) {
    setSelected((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!choferId) {
      toast.error("Seleccioná un chofer");
      return;
    }
    if (selected.length === 0) {
      toast.error("La ruta necesita al menos un envío");
      return;
    }

    startTransition(async () => {
      const result = await updateRuta({
        rutaId,
        choferId,
        fecha,
        envioIds: selected,
      });

      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Ruta guardada");
      setOpen(false);
      router.refresh();
    });
  }

  const ordered = selected
    .map((id) => catalog.get(id))
    .filter(Boolean) as EnvioItem[];

  const disponibles = [
    ...enviosActuales.filter((e) => !selected.includes(e.id)),
    ...enviosPendientes,
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <DialogTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
        Editar
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <div className="border-b bg-gradient-to-br from-primary/12 via-primary/5 to-transparent px-6 pb-5 pt-6">
          <DialogHeader className="gap-3 text-left">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
                <Route className="size-5" />
              </div>
              <div className="space-y-1">
                <DialogTitle className="text-xl font-semibold">
                  Editar ruta
                </DialogTitle>
                <DialogDescription>
                  Agregá o quitá paradas. No podés quitar paradas ya iniciadas.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <form
          onSubmit={handleSubmit}
          className="max-h-[min(75vh,720px)] overflow-y-auto px-6 py-5"
        >
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Chofer *</Label>
                <Select
                  value={choferId}
                  onValueChange={(v) => setChoferId(v ?? "")}
                  items={choferes.map((c) => ({
                    value: c.id,
                    label: formatChoferOptionLabel(
                      c.user.nombre,
                      c.user.rol as Rol | undefined,
                    ),
                  }))}
                >
                  <SelectTrigger className="h-11 w-full">
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {choferes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {formatChoferOptionLabel(
                          c.user.nombre,
                          c.user.rol as Rol | undefined,
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fecha-edit-ruta">Fecha *</Label>
                <Input
                  id="fecha-edit-ruta"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                  className="h-11"
                />
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 text-sm font-semibold">
                  Agregar envíos ({disponibles.length})
                </h3>
                <div className="max-h-[280px] space-y-2 overflow-y-auto rounded-xl border bg-muted/20 p-3">
                  {disponibles.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No hay envíos pendientes para agregar.
                    </p>
                  ) : (
                    disponibles.map((envio) => (
                      <label
                        key={envio.id}
                        className="flex cursor-pointer items-start gap-3 rounded-lg p-2 hover:bg-background/80"
                      >
                        <Checkbox
                          checked={selected.includes(envio.id)}
                          onCheckedChange={() => toggle(envio.id)}
                          disabled={lockedIds.has(envio.id)}
                        />
                        <div className="min-w-0 text-sm">
                          <p className="font-medium">{envio.destinatario}</p>
                          <p className="truncate text-muted-foreground">
                            {envio.direccion}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {envio.cliente.nombre}
                          </p>
                        </div>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    Orden de paradas ({ordered.length})
                  </h3>
                  <OptimizarOrdenButton
                    envioIds={selected}
                    lockedIds={[...lockedIds]}
                    onOptimized={setSelected}
                    disabled={ordered.length < 2}
                  />
                </div>
                <div className="min-h-[200px] space-y-2 rounded-xl border bg-muted/20 p-3">
                  {ordered.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Seleccioná envíos para la ruta.
                    </p>
                  ) : (
                    ordered.map((envio, i) => {
                      const locked = lockedIds.has(envio.id);
                      return (
                        <div
                          key={envio.id}
                          className="flex items-center gap-2 rounded-lg bg-background p-2 text-sm shadow-sm"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">
                              {envio.destinatario}
                              {locked && (
                                <span className="ml-2 text-xs font-normal text-muted-foreground">
                                  (bloqueada)
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {envio.direccion}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => move(envio.id, -1)}
                              disabled={i === 0}
                            >
                              <ChevronUp className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              onClick={() => move(envio.id, 1)}
                              disabled={i === ordered.length - 1}
                            >
                              <ChevronDown className="size-3.5" />
                            </Button>
                            {!locked && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                className="text-destructive"
                                onClick={() => toggle(envio.id)}
                              >
                                ×
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-6 gap-2 border-t bg-muted/20 px-0 pb-0 pt-4 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || ordered.length === 0}>
              {pending ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
